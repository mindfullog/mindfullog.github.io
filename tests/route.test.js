import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, journalHref } from '../src/route.js';

test('an empty hash or "#/" is the Journal', () => {
    assert.deepEqual(parseRoute(''), { screen: 'journal', day: null });
    assert.deepEqual(parseRoute('#'), { screen: 'journal', day: null });
    assert.deepEqual(parseRoute('#/'), { screen: 'journal', day: null });
});

test('"#/tasks" is the Tasks screen', () => {
    assert.deepEqual(parseRoute('#/tasks'), { screen: 'tasks', day: null });
});

test('"#/journal/YYYY-MM-DD" is the Journal at that day', () => {
    assert.deepEqual(parseRoute('#/journal/2026-06-14'), { screen: 'journal', day: '2026-06-14' });
});

test('anything else falls back to the Journal', () => {
    for (const hash of ['#/nope', '#/journal/', '#/journal/yesterday', '#/journal/2026-06-14/x', '#/tasks/x', '#tasks']) {
        assert.deepEqual(parseRoute(hash), { screen: 'journal', day: null }, hash);
    }
});

test('journalHref points at a day and parseRoute reads it back', () => {
    assert.equal(journalHref('2026-06-14'), '#/journal/2026-06-14');
    assert.deepEqual(parseRoute(journalHref('2026-06-14')), { screen: 'journal', day: '2026-06-14' });
});
