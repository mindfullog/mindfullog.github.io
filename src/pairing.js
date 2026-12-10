import { generateSecretKey, getPublicKey } from '../vendor/nostr-tools.js';
import { pairingKeys, pairingMac, verifyPairingMac, encryptBundle, decryptBundle } from './crypto.js';
import { generateCode, parseCode } from './pairing-code.js';
import { roomConfig, isLeader } from './sync.js';
import { getDeviceId, getMeta, putRecord } from './store.js';
import { getClock } from './session.js';
import { validate } from './records.js';

// SPEC §6.2. E is the existing node, N the new one.
export const FAILED = 'Pairing failed: start again';
const TTL_MS = 5 * 60 * 1000;

const bytes = (list, length) => {
    if (!Array.isArray(list) || list.length !== length || !list.every(n => Number.isInteger(n) && n >= 0 && n <= 255)) throw new Error('Bad bytes');
    return Uint8Array.from(list);
};

export const transcript = (a, b) => [a, b].sort().join('|');

export function fingerprint(sdp) {
    const found = /^a=fingerprint:(\S+) (\S+)/m.exec(sdp ?? '');
    if (!found) throw new Error('No fingerprint in SDP');
    return `${found[1].toLowerCase()} ${found[2].toUpperCase()}`;
}

export function validateMac(message, role) {
    if (message?.role !== role || typeof message.nonce !== 'string' || !message.nonce || message.nonce.length > 64) throw new Error('Bad MAC message');
    return { nonce: message.nonce, mac: bytes(message.mac, 32) };
}

export function validateDevice(message) {
    const { deviceId, name, pubkey, addedAt } = message ?? {};
    if (!/^[0-9a-f]{32}$/.test(deviceId) || typeof name !== 'string' || !name || name.length > 100 || !/^[0-9a-f]{64}$/.test(pubkey) || typeof addedAt !== 'string') throw new Error('Bad device');
    return { deviceId, name, pubkey, addedAt };
}

export function validateBundle(bundle) {
    const { accountKey, epoch, oldKeys } = bundle ?? {};
    if (!Number.isInteger(epoch) || epoch < 0 || !Array.isArray(oldKeys)) throw new Error('Bad bundle');
    return {
        accountKey: bytes(accountKey, 32),
        epoch,
        oldKeys: oldKeys.map(old => {
            if (!Number.isInteger(old?.epoch) || old.epoch < 0) throw new Error('Bad bundle');
            return { epoch: old.epoch, key: bytes(old.key, 32) };
        }),
    };
}

// Tests shorten the lifetime with globalThis.__pairingTtlMs and corrupt N's MAC with globalThis.__pairingBadMac.
const ttl = () => globalThis.__pairingTtlMs ?? TTL_MS;
const relaysSetting = async () => (await getMeta('relays')) ?? [];

// Joins the pairing room for `code` and runs the MAC exchange with the first peer. `onSecure(send)` runs once both MACs
// checked out, and `handlers` receive the later messages. A failure, a second peer or expiry leaves the room and calls
// `onEnd(error)`; `finish()` ends it with no error. Resolves to { keys, finish, cancel }.
async function meet({ code, role, ttlMs, handlers, onSecure, onEnd }) {
    const keys = await pairingKeys(code);
    const { joinRoom } = await import('../vendor/trystero-nostr.js');
    const room = joinRoom(roomConfig(await relaysSetting(), keys.roomPassword), keys.roomId);
    const actions = {};
    for (const name of ['mac', 'device', 'bundle', 'ack']) actions[name] = room.makeAction(name);
    const theirs = role === 'E' ? 'N' : 'E';
    let over = false;
    let peer = null;
    let local;
    let verified;
    const secured = new Promise((resolve, reject) => { verified = { resolve, reject }; });
    secured.catch(() => {});

    const end = error => {
        if (over) return;
        over = true;
        clearTimeout(timer);
        verified.reject(error ?? new Error('Ended'));
        room.leave();
        onEnd(error);
    };
    const fail = () => end(new Error(FAILED));
    const timer = setTimeout(fail, ttlMs);

    const send = (name, message) => actions[name].send(message, { target: peer });
    const guard = (name, handler) => {
        actions[name].onMessage = async (message, { peerId }) => {
            if (over) return;
            if (peerId !== peer) return fail();
            try {
                await handler(message);
            } catch {
                fail();
            }
        };
    };

    const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
    guard('mac', async message => {
        const { nonce: theirNonce, mac } = validateMac(message, theirs);
        if (!await verifyPairingMac(keys.kmac, mac, theirs, theirNonce, await local)) throw new Error('Bad MAC');
        verified.resolve();
    });
    for (const [name, handler] of Object.entries(handlers)) {
        guard(name, async message => {
            await secured;
            await handler(message, send);
        });
    }

    room.onPeerJoin = peerId => {
        if (over) return;
        if (peer) return fail();
        peer = peerId;
        local = (async () => {
            const connection = room.getPeers()[peerId];
            return transcript(fingerprint(connection.localDescription.sdp), fingerprint(connection.remoteDescription.sdp));
        })();
        local.then(async value => {
            const mac = globalThis.__pairingBadMac ? new Uint8Array(32) : await pairingMac(keys.kmac, role, nonce, value);
            await send('mac', { role, nonce, mac: Array.from(mac) });
            await secured;
            await onSecure(send);
        }).catch(fail);
    };
    room.onPeerLeave = peerId => {
        if (peerId === peer) fail();
    };
    return { keys, finish: () => end(), cancel: fail };
}

// E: the code is valid for 5 minutes. onDone() runs once N holds the account, onFail() on any failure or expiry.
export async function addDevice({ onDone, onFail } = {}) {
    const code = generateCode();
    const ttlMs = ttl();
    const expiresAt = Date.now() + ttlMs;
    const account = await (await import('./account.js')).getAccount();
    const session = await meet({
        code,
        role: 'E',
        ttlMs,
        onSecure: () => {},
        handlers: {
            async device(message, send) {
                const device = validateDevice(message);
                const record = { id: `device:${device.deviceId}`, type: 'device', hlc: (await getClock()).tick(), base: null, deleted: false, data: device };
                validate(record);
                const bundle = {
                    accountKey: Array.from(account.accountKey),
                    epoch: account.epoch,
                    oldKeys: account.oldKeys.map(({ epoch, key }) => ({ epoch, key: Array.from(key) })),
                };
                const { iv, ct } = await encryptBundle(session.keys.kenc, bundle);
                await putRecord(record);
                await send('bundle', { iv: Array.from(iv), ct: Array.from(ct) });
            },
            ack() {
                session.finish();
            },
        },
        onEnd: error => (error ? onFail?.(error) : onDone?.()),
    });
    return { code, expiresAt, cancel: session.cancel };
}

// N: resolves once this node holds the account, rejects with FAILED. The caller reloads to start syncing.
export async function pairWithCode(text, name) {
    const code = parseCode(text);
    const deviceSecret = generateSecretKey();
    const deviceId = await getDeviceId();
    let settle;
    const result = new Promise((resolve, reject) => { settle = { resolve, reject }; });
    const session = await meet({
        code,
        role: 'N',
        ttlMs: ttl(),
        onSecure: send => send('device', { deviceId, name, pubkey: getPublicKey(deviceSecret), addedAt: new Date().toISOString() }),
        handlers: {
            async bundle(message, send) {
                const { iv, ct } = message;
                const bundle = validateBundle(await decryptBundle(session.keys.kenc, { iv: bytes(iv, 12), ct: Uint8Array.from(ct) }));
                await (await import('./account.js')).joinAccount(bundle, name, deviceSecret);
                await send('ack', true);
                settle.resolve();
                session.finish();
            },
        },
        onEnd: error => error && settle.reject(error),
    });
    return result;
}

export function addDeviceScreen() {
    return {
        code: '',
        remaining: 0,
        failed: false,
        done: false,
        otherTab: false,
        session: null,
        timer: null,

        async start() {
            this.stop();
            this.failed = this.done = false;
            this.otherTab = !isLeader();
            if (this.otherTab) return;
            try {
                this.session = await addDevice({ onDone: () => this.finish({ done: true }), onFail: () => this.finish({ failed: true }) });
            } catch {
                this.failed = true;
                return;
            }
            this.code = this.session.code;
            const tick = () => { this.remaining = Math.max(0, Math.ceil((this.session.expiresAt - Date.now()) / 1000)); };
            tick();
            this.timer = setInterval(tick, 500);
        },

        finish(state) {
            this.stop();
            Object.assign(this, state);
        },

        stop() {
            clearInterval(this.timer);
            this.code = '';
            this.session = null;
        },

        cancel() {
            this.session?.cancel();
        },

        get countdown() {
            return `${Math.floor(this.remaining / 60)}:${String(this.remaining % 60).padStart(2, '0')}`;
        },
    };
}
