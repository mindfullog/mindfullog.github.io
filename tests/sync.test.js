import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roomConfig, pickRelays, DEFAULT_RELAYS, parseRelays, digest, wantIds, batches, isDigest, isIdList, isRecordList } from '../src/sync.js';

test('digest maps each record id to its hlc', () => {
    assert.deepEqual(digest([{ id: 'a', hlc: '1' }, { id: 'b', hlc: '2' }]), { a: '1', b: '2' });
});

test('wantIds lists records the peer has newer or the local node lacks', () => {
    const local = { same: '1', older: '1', newer: '3', mine: '1' };
    const remote = { same: '1', older: '2', newer: '2', fresh: '1' };
    assert.deepEqual(wantIds(local, remote).sort(), ['fresh', 'older']);
});

test('batches splits a list into chunks of at most the given size', () => {
    assert.deepEqual(batches([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
    assert.deepEqual(batches([], 2), []);
});

test('roomConfig uses the mindfullog appId and omits empty relays and password', () => {
    assert.deepEqual(roomConfig([]), { appId: 'mindfullog.github.io' });
});

test('roomConfig passes relays as relayConfig.urls and includes the password', () => {
    assert.deepEqual(roomConfig(['wss://a.example', 'wss://b.example'], 'pw'), {
        appId: 'mindfullog.github.io',
        password: 'pw',
        relayConfig: { urls: ['wss://a.example', 'wss://b.example'] },
    });
});

test('parseRelays reads one URL per line, trimming and dropping blanks', () => {
    assert.deepEqual(parseRelays(' wss://a.example \n\n\twss://b.example\r\n'), ['wss://a.example', 'wss://b.example']);
    assert.deepEqual(parseRelays(''), []);
});

test('payload validators accept the shapes peers send and reject the rest', () => {
    assert.ok(isDigest({ a: '1' }) && isDigest({}));
    assert.ok(!isDigest(null) && !isDigest([]) && !isDigest({ a: 1 }) && !isDigest('x'));
    assert.ok(isIdList(['a', 'b']) && isIdList([]));
    assert.ok(!isIdList('a') && !isIdList([1]) && !isIdList({}));
    assert.ok(isRecordList([{ id: 'a' }]) && isRecordList([]));
    assert.ok(!isRecordList({}) && !isRecordList([null]) && !isRecordList(['a']));
});

test('pickRelays keeps list order, skips unreachable relays and probes only as many as needed', async () => {
    const probed = [];
    const probe = async url => { probed.push(url); return !url.includes('dead'); };
    const list = ['wss://a', 'wss://dead1', 'wss://b', 'wss://dead2', 'wss://c', 'wss://d', 'wss://e'];
    assert.deepEqual(await pickRelays(list, { count: 3, probe }), ['wss://a', 'wss://b', 'wss://c']);
    assert.deepEqual(probed, ['wss://a', 'wss://dead1', 'wss://b', 'wss://dead2', 'wss://c']);
});

test('pickRelays uses the defaults for an empty setting and falls back to the list when none answer', async () => {
    assert.deepEqual(await pickRelays([], { count: 2, probe: async () => true }), DEFAULT_RELAYS.slice(0, 2));
    assert.deepEqual(await pickRelays(['wss://x', 'wss://y'], { probe: async () => false }), ['wss://x', 'wss://y']);
});
