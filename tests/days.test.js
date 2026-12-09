import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextDays, dayHeading } from '../src/days.js';

test('nextDays gives the newest days strictly before the cursor, newest first, at most count', () => {
    const titles = ['2026-06-10', '2026-06-14', '2026-06-12', '2026-06-15', '2026-06-01'];
    assert.deepEqual(nextDays(titles, '2026-06-15', 2), ['2026-06-14', '2026-06-12']);
    assert.deepEqual(nextDays(titles, '2026-06-12', 5), ['2026-06-10', '2026-06-01']);
});

test('nextDays is empty when nothing is older than the cursor', () => {
    assert.deepEqual(nextDays(['2026-06-14'], '2026-06-14', 3), []);
    assert.deepEqual(nextDays([], '2026-06-14', 3), []);
});

test('nextDays ignores duplicates and titles that are not real calendar dates', () => {
    const titles = ['2026-06-14', '2026-06-14', 'projects', '2026-02-31', '2026-6-3', '2026-06-13'];
    assert.deepEqual(nextDays(titles, '2026-06-15', 5), ['2026-06-14', '2026-06-13']);
});

test('dayHeading gives the title and the weekday of that local date', () => {
    assert.deepEqual(dayHeading('2026-12-09'), { title: '2026-12-09', weekday: 'Wednesday' });
    assert.deepEqual(dayHeading('2026-01-04'), { title: '2026-01-04', weekday: 'Sunday' });
});
