import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deviceRows } from '../src/devices.js';

const device = (deviceId, name, addedAt, extra = {}) => ({ id: `device:${deviceId}`, type: 'device', deleted: false, data: { deviceId, name, pubkey: 'p', addedAt, ...extra } });

const NOW = Date.parse('2026-12-10T12:00:00Z');

test('rows name each device with its added date, last synced time and revoked state; this device first', () => {
    const rows = deviceRows({
        devices: [device('B', 'Phone', '2026-12-02T08:00:00Z', { revokedAt: '2026-12-05T08:00:00Z' }), device('A', 'Laptop', '2026-12-01T08:00:00Z')],
        lastSynced: { B: '2026-12-10T11:00:00Z' },
        thisId: 'A',
        now: NOW,
    });
    assert.deepEqual(rows, [
        { deviceId: 'A', name: 'Laptop', added: '2026-12-01', lastSynced: '', revoked: false, isThis: true },
        { deviceId: 'B', name: 'Phone', added: '2026-12-02', lastSynced: '1 hour ago', revoked: true, isThis: false },
    ]);
});

test('a paired device that never synced says so; deleted device records are left out', () => {
    const gone = { ...device('C', 'Old', '2026-12-03T08:00:00Z'), deleted: true };
    const rows = deviceRows({ devices: [device('A', 'Laptop', '2026-12-01T08:00:00Z'), device('B', 'Phone', '2026-12-02T08:00:00Z'), gone], lastSynced: {}, thisId: 'A', now: NOW });
    assert.deepEqual(rows.map(row => [row.deviceId, row.lastSynced]), [['A', ''], ['B', 'Not synced yet']]);
});

test('the other devices are ordered by added date', () => {
    const rows = deviceRows({ devices: [device('C', 'C', '2026-12-04T00:00:00Z'), device('B', 'B', '2026-12-02T00:00:00Z'), device('A', 'A', '2026-12-09T00:00:00Z')], lastSynced: {}, thisId: 'A', now: NOW });
    assert.deepEqual(rows.map(row => row.deviceId), ['A', 'B', 'C']);
});
