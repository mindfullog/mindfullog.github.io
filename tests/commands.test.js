import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateSecretKey, getPublicKey } from '../vendor/nostr-tools.js';
import { signCommand, verifyCommand } from '../src/commands.js';

const ALICE = 'a'.repeat(32);
const BOB = 'b'.repeat(32);
const aliceKey = generateSecretKey();
const bobKey = generateSecretKey();
const devices = [
    { data: { deviceId: ALICE, pubkey: getPublicKey(aliceKey) } },
    { data: { deviceId: BOB, pubkey: getPublicKey(bobKey) } },
];

test('a signed command verifies against the device list', () => {
    const command = signCommand(aliceKey, { from: ALICE, type: 'wipe', payload: { target: BOB } });
    assert.equal(verifyCommand(command, devices), true);
});

test('a changed payload fails', () => {
    const command = signCommand(aliceKey, { from: ALICE, type: 'wipe', payload: { target: BOB } });
    const tampered = { ...command, content: command.content.replace(BOB, ALICE) };
    assert.equal(verifyCommand(tampered, devices), false);
});

test('a command signed by a different device than it claims fails', () => {
    const command = signCommand(bobKey, { from: ALICE, type: 'rotated', payload: {} });
    assert.equal(verifyCommand(command, devices), false);
});

test('an unknown sender fails', () => {
    const command = signCommand(aliceKey, { from: 'c'.repeat(32), type: 'rotated', payload: {} });
    assert.equal(verifyCommand(command, devices), false);
});

test('a revoked sender fails', () => {
    const command = signCommand(aliceKey, { from: ALICE, type: 'rotate', payload: { epoch: 1 } });
    const revoked = [{ data: { ...devices[0].data, revokedAt: '2026-01-01T00:00:00.000Z' } }, devices[1]];
    assert.equal(verifyCommand(command, revoked), false);
});

test('malformed commands fail instead of throwing', () => {
    assert.equal(verifyCommand(null, devices), false);
    assert.equal(verifyCommand({ content: 'not json' }, devices), false);
});
