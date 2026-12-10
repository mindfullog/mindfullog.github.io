import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEntry, parseHabit, habitDefinitions, formatValues } from '../src/habits.js';
import { parse } from '../src/signifiers.js';

const HLC = '0000000001000-0000-test';

test('= is the habit entry signifier', () => {
    assert.deepEqual(parse('= read'), { signifier: '=', priority: false, rest: 'read' });
    assert.deepEqual(parse('=read'), { signifier: '-', priority: false, rest: '=read' });
});

test('= read is a boolean entry', () => {
    assert.deepEqual(parseEntry('= read'), { habit: 'read', values: [], value: '' });
});

test('= water 250 gives one value', () => {
    assert.deepEqual(parseEntry('= water 250'), { habit: 'water', values: [250], value: '250' });
    assert.deepEqual(parseEntry('= water 1.5'), { habit: 'water', values: [1.5], value: '1.5' });
});

test('= workout 60x10 gives the values in order', () => {
    assert.deepEqual(parseEntry('= workout 60x10'), { habit: 'workout', values: [60, 10], value: '60x10' });
    assert.deepEqual(parseEntry('= lift 22.5x8x3').values, [22.5, 8, 3]);
});

test('a value that is not numbers split by x has no values', () => {
    for (const value of ['abc', '250 ml', '60x', 'x10', '60xx10', '-5', '60 x 10', '1e3']) {
        assert.deepEqual(parseEntry(`= workout ${value}`), { habit: 'workout', values: null, value }, value);
    }
});

test('a priority star is allowed and only the first line counts', () => {
    assert.deepEqual(parseEntry('* = water 250\nnote'), { habit: 'water', values: [250], value: '250' });
});

test('anything but a named = block is not an entry', () => {
    for (const text of ['', 'read', '. read', '= ', '=', 'o = read', '- = read']) {
        assert.equal(parseEntry(text), null, text);
    }
});

test('parseHabit reads type, params, goal and chart from properties', () => {
    assert.deepEqual(parseHabit('type:: quantified\nparams:: weight kg, reps\ngoal:: 8\nchart:: volume'), {
        type: 'quantified',
        params: [{ name: 'weight', unit: 'kg' }, { name: 'reps', unit: '' }],
        goal: 8,
        chart: 'volume',
    });
    assert.deepEqual(parseHabit('type:: quantified\nparams:: amount ml\ngoal:: 2000'), {
        type: 'quantified',
        params: [{ name: 'amount', unit: 'ml' }],
        goal: 2000,
        chart: null,
    });
});

test('parseHabit keeps the first of a duplicated property, as setProperty edits that one', () => {
    const habit = parseHabit('type:: quantified\ngoal:: 8\ngoal:: 9\ntype:: boolean');
    assert.equal(habit.type, 'quantified');
    assert.equal(habit.goal, 8);
});

test('parseHabit defaults to a boolean habit with no params, goal or chart', () => {
    const none = { type: 'boolean', params: [], goal: null, chart: null };
    assert.deepEqual(parseHabit(''), none);
    assert.deepEqual(parseHabit('type:: boolean\nparams::\ngoal::\nchart::'), none);
    assert.deepEqual(parseHabit('type:: nonsense\ngoal:: lots'), none);
});

test('habitDefinitions reads each live habit page from its first top-level block', () => {
    const page = (title, deleted = false) => ({ id: `page:${title}`, type: 'page', hlc: HLC, base: null, deleted, data: { title, kind: 'named', createdAt: 'x' } });
    const block = (id, title, order, text, parentId = null) => ({ id, type: 'block', hlc: HLC, base: null, deleted: false, data: { pageId: `page:${title}`, parentId, order, text, createdAt: 'x' } });
    const pages = [page('habits/water'), page('habits/read'), page('habits/gone', true), page('habits intro'), page('notes')];
    const blocks = [
        block('w2', 'habits/water', 'n', 'goal:: 1'),
        block('w1', 'habits/water', 'b', 'type:: quantified\nparams:: amount ml\ngoal:: 2000'),
        block('w3', 'habits/water', 'a', 'type:: boolean', 'w1'),
        block('g1', 'habits/gone', 'b', 'type:: quantified'),
        block('i1', 'habits intro', 'b', 'type:: quantified'),
    ];
    const defs = habitDefinitions(blocks, pages);
    assert.deepEqual([...defs.keys()].sort(), ['page:habits/read', 'page:habits/water']);
    assert.deepEqual(defs.get('page:habits/water'), { name: 'water', type: 'quantified', params: [{ name: 'amount', unit: 'ml' }], goal: 2000, chart: null });
    assert.deepEqual(defs.get('page:habits/read'), { name: 'read', type: 'boolean', params: [], goal: null, chart: null });
});

test('formatValues shows each value with the unit of its param', () => {
    const params = [{ name: 'weight', unit: 'kg' }, { name: 'reps', unit: '' }];
    assert.equal(formatValues([250], [{ name: 'amount', unit: 'ml' }]), '250 ml');
    assert.equal(formatValues([60, 10], params), '60 kg × 10');
    assert.equal(formatValues([60, 10], []), '60 × 10');
    assert.equal(formatValues([], params), '');
});
