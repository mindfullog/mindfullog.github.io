import { allRecords, deleteDatabase, forgetDatabase, getDevice, getDeviceId, putRecord, setMeta } from './store.js';
import { getClock } from './session.js';
import { editRecord } from './records.js';
import { getAccount, rotateAccount } from './account.js';
import { signCommand, verifyCommand } from './commands.js';
import { requireLeader, restartSync, sendCommand, stopSync } from './sync.js';

const isKey = list => Array.isArray(list) && list.length === 32 && list.every(n => Number.isInteger(n) && n >= 0 && n <= 255);

// A closing peer connection can drop messages still being sent, so give them a moment before leaving the room.
const SETTLE_MS = 500;
const settle = () => new Promise(resolve => setTimeout(resolve, SETTLE_MS));

// How long a peer has to confirm that it took the new key.
const ACK_MS = 3000;
const pendingAcks = new Map();

function awaitAck(deviceId, epoch) {
    return new Promise(resolve => {
        const done = acked => {
            clearTimeout(timer);
            if (pendingAcks.get(deviceId)?.epoch === epoch) pendingAcks.delete(deviceId);
            resolve(acked);
        };
        const timer = setTimeout(() => done(false), ACK_MS);
        pendingAcks.set(deviceId, { epoch, done: () => done(true) });
    });
}

// SPEC §6.4. Makes the account key for epoch + 1, sends it to every connected peer that is not revoked (and not in
// `except`), then moves this node to the new room whatever happened to the peers. Resolves to the names of the devices
// that did not confirm the new key.
export async function rotateKey({ except = [] } = {}) {
    requireLeader('Rotating the key');
    const account = await getAccount();
    const deviceId = await getDeviceId();
    const next = { epoch: account.epoch + 1, accountKey: crypto.getRandomValues(new Uint8Array(32)) };
    const command = signCommand(account.deviceSecret, { from: deviceId, type: 'rotate', payload: { epoch: next.epoch, accountKey: Array.from(next.accountKey), revoked: except } });
    const others = (await allRecords('device')).filter(({ deleted, data }) => !deleted && data.deviceId !== deviceId && !data.revokedAt && !except.includes(data.deviceId));
    const results = await Promise.all(others.map(async ({ data }) => {
        const acked = awaitAck(data.deviceId, next.epoch);
        try {
            if (await sendCommand(command, data.deviceId) && await acked) return null;
        } catch (error) {
            console.warn('rotate: could not send the key', error?.message);
        }
        return data.name;
    }));
    await rotateAccount(next);
    await settle();
    await restartSync(await getAccount());
    return results.filter(Boolean);
}

// SPEC §6.5. Revokes the device, tells it to wipe if it is connected, then rotates the key without it.
export async function removeDevice(deviceId) {
    requireLeader('Rotating the key');
    const record = await getDevice(deviceId);
    await putRecord(editRecord(record, { revokedAt: new Date().toISOString() }, (await getClock([record])).tick()));
    const account = await getAccount();
    try {
        await sendCommand(signCommand(account.deviceSecret, { from: await getDeviceId(), type: 'wipe', payload: { deviceId } }), deviceId);
    } catch (error) {
        console.warn('rotate: could not send the wipe', error?.message);
    }
    return rotateKey({ except: [deviceId] });
}

// Every tab of a removed device stops and shows the message, so none of them can recreate the database.
const WIPE_CHANNEL = 'mindfullog-wipe';
let wipeChannel = null;

function wipeChannelOpen() {
    if (!wipeChannel && typeof BroadcastChannel !== 'undefined') wipeChannel = new BroadcastChannel(WIPE_CHANNEL);
    return wipeChannel;
}

function showRemoved() {
    const message = document.createElement('main');
    message.dataset.testid = 'removed-message';
    message.style.cssText = 'padding:2rem;font-weight:700';
    message.textContent = 'This device was removed from the account.';
    document.body.replaceChildren(message);
}

// Call in every tab at load: a wipe in one tab stops this one too.
export function listenForWipe() {
    const channel = wipeChannelOpen();
    if (!channel) return;
    channel.onmessage = async () => {
        stopSync();
        await forgetDatabase();
        showRemoved();
    };
}

// SPEC §6.5 step 5: deletes the database, the service worker caches and localStorage, then shows the message.
export async function wipeThisDevice() {
    stopSync();
    wipeChannelOpen()?.postMessage('wipe');
    await deleteDatabase();
    localStorage.clear();
    sessionStorage.clear();
    await Promise.all((await caches.keys()).map(name => caches.delete(name)));
    await Promise.all((await navigator.serviceWorker.getRegistrations()).map(registration => registration.unregister()));
    showRemoved();
}

async function markRevoked(deviceIds) {
    if (!Array.isArray(deviceIds)) return;
    const me = await getDeviceId();
    for (const deviceId of deviceIds) {
        const record = typeof deviceId === 'string' && deviceId !== me ? await getDevice(deviceId) : undefined;
        if (record && !record.data.revokedAt) await putRecord(editRecord(record, { revokedAt: new Date().toISOString() }, (await getClock([record])).tick()));
    }
}

async function handle(command, reply) {
    if (!verifyCommand(command, await allRecords('device'))) return;
    const { from, type, payload } = JSON.parse(command.content);
    const account = await getAccount();
    if (type === 'rotate' && Number.isInteger(payload?.epoch) && payload.epoch > account.epoch && isKey(payload.accountKey)) {
        await rotateAccount({ epoch: payload.epoch, accountKey: Uint8Array.from(payload.accountKey) });
        await markRevoked(payload.revoked);
        try {
            await reply?.(signCommand(account.deviceSecret, { from: await getDeviceId(), type: 'rotate-ack', payload: { epoch: payload.epoch } }));
        } catch (error) {
            console.warn('rotate: could not confirm the key', error?.message);
        }
        await restartSync(await getAccount());
    }
    if (type === 'rotate-ack') {
        const pending = pendingAcks.get(from);
        if (pending && pending.epoch === payload?.epoch) pending.done();
    }
    if (type === 'wipe' && payload?.deviceId === await getDeviceId()) await wipeThisDevice();
    if (type === 'rotated' && Number.isInteger(payload?.epoch) && payload.epoch > account.epoch) {
        await setMeta('rotated', true);
        location.reload();
    }
}

// Commands from the peers are handled one at a time: two rotates for the same epoch must not both rotate the account.
let queue = Promise.resolve();

// A command from a peer in the current room. `reply(command)` sends one back to that peer.
export function onCommand(command, reply) {
    const run = queue.then(() => handle(command, reply));
    queue = run.catch(() => {});
    return run;
}

// The signed answer for a node that said hello in an old room: wipe for a revoked device, rotated for the others.
// Null when the node is not on the device list.
export async function answerOldRoom(deviceId) {
    const device = (await getDevice(deviceId))?.data;
    if (!device) return null;
    const account = await getAccount();
    const [type, payload] = device.revokedAt ? ['wipe', { deviceId }] : ['rotated', { epoch: account.epoch }];
    return signCommand(account.deviceSecret, { from: await getDeviceId(), type, payload });
}
