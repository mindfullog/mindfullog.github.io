import { test } from 'node:test';
import assert from 'node:assert/strict';
import { relativeTime, syncedLabel } from '../src/last-synced.js';

const NOW = Date.parse('2026-12-10T12:00:00Z');
const ago = ms => new Date(NOW - ms).toISOString();

test('relativeTime reads "just now" under a minute', () => {
    assert.equal(relativeTime(ago(20_000), NOW), 'just now');
    assert.equal(relativeTime(ago(-5_000), NOW), 'just now');
});

test('relativeTime counts minutes, hours and days', () => {
    assert.equal(relativeTime(ago(60_000), NOW), '1 minute ago');
    assert.equal(relativeTime(ago(5 * 60_000), NOW), '5 minutes ago');
    assert.equal(relativeTime(ago(3_600_000), NOW), '1 hour ago');
    assert.equal(relativeTime(ago(7 * 3_600_000), NOW), '7 hours ago');
    assert.equal(relativeTime(ago(2 * 86_400_000), NOW), '2 days ago');
});

test('syncedLabel is "Not synced yet" without any sync', () => {
    assert.equal(syncedLabel({}, {}, NOW), 'Not synced yet');
    assert.equal(syncedLabel(undefined, {}, NOW), 'Not synced yet');
});

test('syncedLabel names the most recently synced peer', () => {
    const lastSynced = { a: ago(3_600_000), b: ago(120_000) };
    const names = { a: 'Phone', b: 'Laptop' };
    assert.equal(syncedLabel(lastSynced, names, NOW), 'Synced with Laptop 2 minutes ago');
});

test('syncedLabel falls back to "another device" for an unknown peer', () => {
    assert.equal(syncedLabel({ x: ago(1000) }, {}, NOW), 'Synced with another device just now');
});
