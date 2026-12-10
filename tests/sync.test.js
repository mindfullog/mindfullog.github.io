import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roomConfig, parseRelays } from '../src/sync.js';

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
