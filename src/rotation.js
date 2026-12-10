import { allRecords, deleteDatabase, getDeviceId, getMeta, putRecord, setMeta } from './store.js';
import { getClock } from './session.js';
import { editRecord } from './records.js';
import { getAccount, rotateAccount } from './account.js';
import { signCommand, verifyCommand } from './commands.js';
import { isLeader, restartSync, sendCommand, stopSync } from './sync.js';

export const OTHER_TAB = 'Rotating the key runs in one tab only. Close the other Mindfullog tabs and try again.';

const isKey = list => Array.isArray(list) && list.length === 32 && list.every(n => Number.isInteger(n) && n >= 0 && n <= 255);

// A closing peer connection can drop messages still being sent, so give them a moment before leaving the room.
const SETTLE_MS = 500;
const settle = () => new Promise(resolve => setTimeout(resolve, SETTLE_MS));

// SPEC §6.4. Makes the account key for epoch + 1, sends it to every connected peer that is not revoked (and not in
// `except`), then moves this node to the new room. Resolves to the devices that did not get the key.
export async function rotateKey({ except = [] } = {}) {
    if (!isLeader()) throw new Error(OTHER_TAB);
    const account = await getAccount();
    const deviceId = await getDeviceId();
    const next = { epoch: account.epoch + 1, accountKey: crypto.getRandomValues(new Uint8Array(32)) };
    const command = signCommand(account.deviceSecret, { from: deviceId, type: 'rotate', payload: { epoch: next.epoch, accountKey: Array.from(next.accountKey), revoked: except } });
    const others = (await allRecords('device')).filter(({ deleted, data }) => !deleted && data.deviceId !== deviceId && !data.revokedAt && !except.includes(data.deviceId));
    const missed = [];
    for (const { data } of others) {
        if (!await sendCommand(command, data.deviceId)) missed.push(data.name);
    }
    await rotateAccount(next);
    await settle();
    await restartSync(await getAccount());
    return missed;
}

// SPEC §6.5. Revokes the device, tells it to wipe if it is connected, then rotates the key without it.
export async function removeDevice(deviceId) {
    if (!isLeader()) throw new Error(OTHER_TAB);
    const record = (await allRecords('device')).find(({ data }) => data.deviceId === deviceId);
    await putRecord(editRecord(record, { revokedAt: new Date().toISOString() }, (await getClock([record])).tick()));
    const account = await getAccount();
    await sendCommand(signCommand(account.deviceSecret, { from: await getDeviceId(), type: 'wipe', payload: { deviceId } }), deviceId);
    return rotateKey({ except: [deviceId] });
}

// SPEC §6.5 step 5: deletes the database, the service worker caches and localStorage, then shows the message.
export async function wipeThisDevice() {
    stopSync();
    await deleteDatabase();
    localStorage.clear();
    sessionStorage.clear();
    await Promise.all((await caches.keys()).map(name => caches.delete(name)));
    await Promise.all((await navigator.serviceWorker.getRegistrations()).map(registration => registration.unregister()));
    const message = document.createElement('main');
    message.dataset.testid = 'removed-message';
    message.style.cssText = 'padding:2rem;font-weight:700';
    message.textContent = 'This device was removed from the account.';
    document.body.replaceChildren(message);
}

// A command from a peer in the current room.
export async function onCommand(command) {
    if (!verifyCommand(command, await allRecords('device'))) return;
    const { type, payload } = JSON.parse(command.content);
    const account = await getAccount();
    if (type === 'rotate' && Number.isInteger(payload?.epoch) && payload.epoch > account.epoch && isKey(payload.accountKey)) {
        await rotateAccount({ epoch: payload.epoch, accountKey: Uint8Array.from(payload.accountKey) });
        await restartSync(await getAccount());
    }
    if (type === 'wipe' && payload?.deviceId === await getDeviceId()) await wipeThisDevice();
    if (type === 'rotated' && Number.isInteger(payload?.epoch) && payload.epoch > account.epoch) {
        await setMeta('rotated', true);
        location.reload();
    }
}

// The signed answer for a node that said hello in an old room: wipe for a revoked device, rotated for the others.
// Null when the node is not on the device list.
export async function answerOldRoom(deviceId) {
    const device = (await allRecords('device')).find(({ deleted, data }) => !deleted && data.deviceId === deviceId)?.data;
    if (!device) return null;
    const account = await getAccount();
    const [type, payload] = device.revokedAt ? ['wipe', { deviceId }] : ['rotated', { epoch: account.epoch }];
    return signCommand(account.deviceSecret, { from: await getDeviceId(), type, payload });
}

// The notice on a node that was left behind. It keeps its data; pairing again replaces the keys.
export function rotatedNotice() {
    return {
        rotated: false,
        code: '',
        error: '',
        busy: false,

        async init() {
            this.rotated = Boolean(await getMeta('rotated'));
        },

        async pair() {
            this.busy = true;
            this.error = '';
            try {
                const deviceId = await getDeviceId();
                const me = (await allRecords('device')).find(({ data }) => data.deviceId === deviceId);
                await (await import('./pairing.js')).pairWithCode(this.code, me.data.name);
                location.reload();
            } catch (error) {
                this.error = error.message;
                this.busy = false;
            }
        },
    };
}
