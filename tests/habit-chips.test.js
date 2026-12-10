import { test } from 'node:test';
import assert from 'node:assert/strict';
import { habitChips } from '../src/habits.js';

const habits = new Map([
    ['page:habits/read', { name: 'read', type: 'boolean' }],
    ['page:habits/water', { name: 'water', type: 'quantified' }],
    ['page:habits/floss', { name: 'floss', type: 'boolean' }],
]);

test('a boolean habit with no entry today has a chip; a quantified habit has none', () => {
    assert.deepEqual(habitChips(habits, ['write code']), [{ id: 'page:habits/floss', name: 'floss' }, { id: 'page:habits/read', name: 'read' }]);
});

test('a habit with an entry today has no chip', () => {
    assert.deepEqual(habitChips(habits, ['= read', 'a note']), [{ id: 'page:habits/floss', name: 'floss' }]);
    assert.deepEqual(habitChips(habits, ['= Read', '= floss']), []);
});

test('an entry for a habit with no page makes no chip, and text that merely mentions a habit is not an entry', () => {
    assert.deepEqual(habitChips(habits, ['= run', '- = read']), [{ id: 'page:habits/floss', name: 'floss' }, { id: 'page:habits/read', name: 'read' }]);
});

test('no definitions, no chips', () => {
    assert.deepEqual(habitChips(new Map(), ['= read']), []);
    assert.deepEqual(habitChips(null, []), []);
});
