import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newDek, newSalt, wrapDek, unwrapDek, encryptRecord, decryptRecord, roomId, roomPassword, pairingKeys, pairingMac, verifyPairingMac, encryptBundle, decryptBundle } from '../src/crypto.js';

const ITER = 1000;

test('a DEK wrapped with a passphrase unwraps with it and decrypts what the original encrypted', async () => {
    const dek = await newDek();
    const salt = newSalt();
    const wrapped = await wrapDek(dek, 'correct horse battery', salt, ITER);
    const sealed = await encryptRecord(dek, { base: null, deleted: false, data: { text: 'hi' } });
    const back = await unwrapDek(wrapped, 'correct horse battery', salt, ITER);
    assert.deepEqual(await decryptRecord(back, sealed), { base: null, deleted: false, data: { text: 'hi' } });
});

test('unwrapping with a wrong passphrase fails', async () => {
    const salt = newSalt();
    const wrapped = await wrapDek(await newDek(), 'correct horse battery', salt, ITER);
    await assert.rejects(unwrapDek(wrapped, 'wrong horse battery', salt, ITER));
});

test('each encryption uses a fresh IV', async () => {
    const dek = await newDek();
    const fields = { base: 'x', deleted: true, data: { a: 1 } };
    const one = await encryptRecord(dek, fields);
    const two = await encryptRecord(dek, fields);
    assert.equal(one.iv.length, 12);
    assert.notDeepEqual(one.iv, two.iv);
    assert.notDeepEqual(one.ct, two.ct);
    assert.deepEqual(await decryptRecord(dek, two), fields);
});

test('a ciphertext only decrypts under the id, type and hlc it was sealed with', async () => {
    const dek = await newDek();
    const sealed = { id: 'a', type: 'block', hlc: 'h1', ...await encryptRecord(dek, { id: 'a', type: 'block', hlc: 'h1', base: null, deleted: false, data: {} }) };
    assert.deepEqual(await decryptRecord(dek, sealed), { base: null, deleted: false, data: {} });
    await assert.rejects(decryptRecord(dek, { ...sealed, id: 'b' }));
    await assert.rejects(decryptRecord(dek, { ...sealed, hlc: 'h2' }));
});

test('the unwrapped DEK is not extractable unless asked', async () => {
    const salt = newSalt();
    const wrapped = await wrapDek(await newDek(), 'correct horse battery', salt, ITER);
    assert.equal((await unwrapDek(wrapped, 'correct horse battery', salt, ITER)).extractable, false);
    assert.equal((await unwrapDek(wrapped, 'correct horse battery', salt, ITER, true)).extractable, true);
});

const accountKey = new Uint8Array(32).fill(7);

test('the room ID and password are stable per account key and epoch and differ across epochs', async () => {
    const id = await roomId(accountKey, 0);
    const pw = await roomPassword(accountKey, 0);
    assert.match(id, /^[0-9a-f]{32}$/);
    assert.match(pw, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(await roomId(accountKey, 0), id);
    assert.equal(await roomPassword(accountKey, 0), pw);
    assert.notEqual(await roomId(accountKey, 1), id);
    assert.notEqual(await roomPassword(accountKey, 1), pw);
    assert.notEqual(await roomId(new Uint8Array(32).fill(8), 0), id);
});

test('pairing keys come from the parsed code, so any spelling of it gives the same keys', async () => {
    const one = await pairingKeys('01AB-CDEF-GHJK-MNPQ');
    const two = await pairingKeys('oiab cdef ghjk mnpq');
    assert.match(one.roomId, /^[0-9a-f]{32}$/);
    assert.match(one.roomPassword, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(two.roomId, one.roomId);
    assert.equal(two.roomPassword, one.roomPassword);
    const other = await pairingKeys('01AB-CDEF-GHJK-MNPR');
    assert.notEqual(other.roomId, one.roomId);
    assert.notEqual(other.roomPassword, one.roomPassword);
    assert.notEqual(one.roomId, await roomId(accountKey, 0));
});

test('a pairing MAC verifies for the right code, role, nonce and transcript only', async () => {
    const { kmac } = await pairingKeys('01AB-CDEF-GHJK-MNPQ');
    const mac = await pairingMac(kmac, 'E', 'n1', 'fpA|fpB');
    assert.equal(mac.length, 32);
    assert.equal(await verifyPairingMac(kmac, mac, 'E', 'n1', 'fpA|fpB'), true);
    assert.equal(await verifyPairingMac((await pairingKeys('01AB-CDEF-GHJK-MNPR')).kmac, mac, 'E', 'n1', 'fpA|fpB'), false);
    assert.equal(await verifyPairingMac(kmac, mac, 'N', 'n1', 'fpA|fpB'), false);
    assert.equal(await verifyPairingMac(kmac, mac, 'E', 'n2', 'fpA|fpB'), false);
    assert.equal(await verifyPairingMac(kmac, mac, 'E', 'n1', 'fpA|fpC'), false);
});

test('a key bundle round-trips under the pairing code and fails under another', async () => {
    const { kenc } = await pairingKeys('01AB-CDEF-GHJK-MNPQ');
    const bundle = { accountKey: 'a2V5', epoch: 2, oldKeys: ['b2xk'] };
    const sealed = await encryptBundle(kenc, bundle);
    assert.equal(sealed.iv.length, 12);
    assert.deepEqual(await decryptBundle(kenc, sealed), bundle);
    await assert.rejects(decryptBundle((await pairingKeys('01AB-CDEF-GHJK-MNPR')).kenc, sealed));
});
