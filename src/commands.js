import { finalizeEvent, verifyEvent } from '../vendor/nostr-tools.js';

const KIND = 24133;
const MAX_SKEW_MS = 10 * 60 * 1000;

const plain = ({ kind, created_at, tags, content, pubkey, id, sig }) => ({ kind, created_at, tags, content, pubkey, id, sig });

export function signCommand(deviceSecret, { from, type, payload }) {
    const time = new Date().toISOString();
    return finalizeEvent({ kind: KIND, created_at: Math.floor(Date.now() / 1000), tags: [], content: JSON.stringify({ from, type, payload, time }) }, deviceSecret);
}

// True when a non-revoked device on the list signed the command and its signed time is within 10 minutes of `now`.
export function verifyCommand(command, devices, { now = Date.now() } = {}) {
    try {
        const { from, time } = JSON.parse(command.content);
        const device = devices.find(({ deleted, data }) => !deleted && data.deviceId === from)?.data;
        return Boolean(device) && !device.revokedAt && Math.abs(now - Date.parse(time)) <= MAX_SKEW_MS
            && command.kind === KIND && command.pubkey === device.pubkey && verifyEvent(plain(command));
    } catch {
        return false;
    }
}

// A peer proves which device it is by signing the transcript of the DTLS fingerprints of this connection
// (SPEC §6.2 step 3), so a hello cannot be replayed on another connection.
export function signHello(deviceSecret, { from, transcript }) {
    return signCommand(deviceSecret, { from, type: 'hello', payload: { transcript } });
}

// The deviceId that sent a valid hello for this connection's transcript, or null.
export function verifyHello(command, devices, transcript) {
    if (!verifyCommand(command, devices)) return null;
    const { from, type, payload } = JSON.parse(command.content);
    return type === 'hello' && payload?.transcript === transcript ? from : null;
}
