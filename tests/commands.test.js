import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateSecretKey, getPublicKey } from '../vendor/nostr-tools.js';
import { signCommand, verifyCommand, signHello, verifyHello } from '../src/commands.js';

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

const MIN = 60 * 1000;

test('a command signed more than 10 minutes from now fails, in either direction', () => {
    const command = signCommand(aliceKey, { from: ALICE, type: 'rotate', payload: {} });
    assert.equal(verifyCommand(command, devices, { now: Date.now() + 9 * MIN }), true);
    assert.equal(verifyCommand(command, devices, { now: Date.now() + 11 * MIN }), false);
    assert.equal(verifyCommand(command, devices, { now: Date.now() - 11 * MIN }), false);
});

test('a command with no usable time fails', () => {
    const command = signCommand(aliceKey, { from: ALICE, type: 'rotate', payload: {} });
    assert.equal(verifyCommand({ ...command, content: JSON.stringify({ from: ALICE, type: 'rotate', payload: {} }) }, devices), false);
});

test('a hello verifies to the sender device id for the connection it was signed for', () => {
    const hello = signHello(aliceKey, { from: ALICE, transcript: 'sha-256 AA|sha-256 BB' });
    assert.equal(verifyHello(hello, devices, 'sha-256 AA|sha-256 BB'), ALICE);
});

test('a hello replayed on another connection fails', () => {
    const hello = signHello(aliceKey, { from: ALICE, transcript: 'sha-256 AA|sha-256 BB' });
    assert.equal(verifyHello(hello, devices, 'sha-256 AA|sha-256 CC'), null);
});

test('a hello from a revoked or unknown device, or signed with another key, fails', () => {
    const revoked = [{ data: { ...devices[0].data, revokedAt: '2026-01-01T00:00:00.000Z' } }, devices[1]];
    assert.equal(verifyHello(signHello(aliceKey, { from: ALICE, transcript: 't' }), revoked, 't'), null);
    assert.equal(verifyHello(signHello(aliceKey, { from: 'c'.repeat(32), transcript: 't' }), devices, 't'), null);
    assert.equal(verifyHello(signHello(bobKey, { from: ALICE, transcript: 't' }), devices, 't'), null);
});

test('only a hello counts as a hello', () => {
    const rotate = signCommand(aliceKey, { from: ALICE, type: 'rotate', payload: { transcript: 't' } });
    assert.equal(verifyHello(rotate, devices, 't'), null);
    assert.equal(verifyHello(null, devices, 't'), null);
});
