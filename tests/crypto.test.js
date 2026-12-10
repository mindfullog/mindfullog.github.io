import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newDek, newSalt, wrapDek, unwrapDek, encryptRecord, decryptRecord } from '../src/crypto.js';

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
