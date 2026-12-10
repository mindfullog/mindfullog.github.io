import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transcript, fingerprint, validateMac, validateDevice, validateBundle } from '../src/pairing.js';

const SDP = 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\na=group:BUNDLE 0\r\na=fingerprint:sha-256 ab:CD:01\r\na=setup:actpass\r\n';

test('the transcript is the same whichever side builds it', () => {
    assert.equal(transcript('sha-256 BB', 'sha-256 AA'), 'sha-256 AA|sha-256 BB');
    assert.equal(transcript('sha-256 AA', 'sha-256 BB'), 'sha-256 AA|sha-256 BB');
});

test('the fingerprint is read from the a=fingerprint line, algorithm lower case and hex upper case', () => {
    assert.equal(fingerprint(SDP), 'sha-256 AB:CD:01');
});

test('an SDP without a fingerprint is rejected', () => {
    assert.throws(() => fingerprint('v=0\r\n'), /fingerprint/);
    assert.throws(() => fingerprint(undefined), /fingerprint/);
});

const mac = { role: 'N', nonce: 'abc', mac: Array(32).fill(7) };

test('a MAC message from the expected role is accepted and its MAC becomes bytes', () => {
    const parsed = validateMac(mac, 'N');
    assert.equal(parsed.nonce, 'abc');
    assert.deepEqual(parsed.mac, new Uint8Array(32).fill(7));
});

test('a MAC message with the wrong role, a missing nonce or a short MAC is rejected', () => {
    assert.throws(() => validateMac(mac, 'E'));
    assert.throws(() => validateMac({ ...mac, nonce: '' }, 'N'));
    assert.throws(() => validateMac({ ...mac, mac: [1, 2] }, 'N'));
    assert.throws(() => validateMac({ ...mac, mac: Array(32).fill(300) }, 'N'));
    assert.throws(() => validateMac(null, 'N'));
});

const device = { deviceId: 'a'.repeat(32), name: 'Laptop', pubkey: 'b'.repeat(64), addedAt: '2026-12-10T10:00:00.000Z' };

test('a device message needs a hex id, a name, a hex public key and a date, and drops other fields', () => {
    assert.deepEqual(validateDevice({ ...device, extra: 1 }), device);
    assert.throws(() => validateDevice({ ...device, deviceId: 'zz' }));
    assert.throws(() => validateDevice({ ...device, name: '' }));
    assert.throws(() => validateDevice({ ...device, pubkey: 'b' }));
    assert.throws(() => validateDevice({ ...device, addedAt: 5 }));
});

test('a bundle turns its key arrays into bytes', () => {
    const bundle = validateBundle({ accountKey: Array(32).fill(1), epoch: 2, oldKeys: [{ epoch: 1, key: Array(32).fill(3) }] });
    assert.deepEqual(bundle.accountKey, new Uint8Array(32).fill(1));
    assert.equal(bundle.epoch, 2);
    assert.deepEqual(bundle.oldKeys, [{ epoch: 1, key: new Uint8Array(32).fill(3) }]);
});

test('a bundle with a short key or a bad epoch is rejected', () => {
    assert.throws(() => validateBundle({ accountKey: [1], epoch: 0, oldKeys: [] }));
    assert.throws(() => validateBundle({ accountKey: Array(32).fill(1), epoch: -1, oldKeys: [] }));
    assert.throws(() => validateBundle({ accountKey: Array(32).fill(1), epoch: 0, oldKeys: [{ epoch: 0, key: [] }] }));
});
