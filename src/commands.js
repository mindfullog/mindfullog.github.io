import { finalizeEvent, verifyEvent } from '../vendor/nostr-tools.js';

const KIND = 24133;

const plain = ({ kind, created_at, tags, content, pubkey, id, sig }) => ({ kind, created_at, tags, content, pubkey, id, sig });

export function signCommand(deviceSecret, { from, type, payload }) {
    const time = new Date().toISOString();
    return finalizeEvent({ kind: KIND, created_at: Math.floor(Date.now() / 1000), tags: [], content: JSON.stringify({ from, type, payload, time }) }, deviceSecret);
}

export function verifyCommand(command, devices) {
    try {
        const { from } = JSON.parse(command.content);
        const device = devices.find(({ data }) => data.deviceId === from)?.data;
        return Boolean(device) && !device.revokedAt && command.kind === KIND && command.pubkey === device.pubkey && verifyEvent(plain(command));
    } catch {
        return false;
    }
}
