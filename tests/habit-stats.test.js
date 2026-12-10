import { test } from 'node:test';
import assert from 'node:assert/strict';
import { entriesFor, series, streaks } from '../src/habit-stats.js';

const HLC = '0000000001000-0000-test';
const page = title => ({ id: `page:${title}`, type: 'page', hlc: HLC, base: null, deleted: false, data: { title, kind: title.startsWith('20') ? 'journal' : 'named', createdAt: 'x' } });
const block = (id, title, text, deleted = false, createdAt = 'x') => ({ id, type: 'block', hlc: HLC, base: null, deleted, data: { pageId: `page:${title}`, parentId: null, order: 'n', text, createdAt } });
const habit = (name, type = 'quantified', params = [], chart = null) => ({ name, type, params, goal: null, chart });
const flat = [{ name: 'amount', unit: '' }];
const pair = [{ name: 'weight', unit: 'kg' }, { name: 'reps', unit: '' }];

test('entriesFor gives the date and amount of each live entry of the habit on a journal page', () => {
    const pages = [page('2026-12-01'), page('2026-12-02')];
    const blocks = [
        block('a', '2026-12-01', '= water 250'),
        block('b', '2026-12-01', '= Water 500'),
        block('c', '2026-12-02', '= workout 60x10'),
        block('d', '2026-12-02', '= water 100', true),
        block('e', '2026-12-02', '= water abc'),
        block('f', '2026-12-02', '= read'),
        block('g', '2026-12-02', 'water 100'),
    ];
    assert.deepEqual(entriesFor(habit('water', 'quantified', flat), blocks, pages), [{ date: '2026-12-01', amount: 250 }, { date: '2026-12-01', amount: 500 }]);
    assert.deepEqual(entriesFor(habit('workout', 'quantified', pair), blocks, pages), [{ date: '2026-12-02', amount: 600 }]);
    assert.deepEqual(entriesFor(habit('read', 'boolean'), blocks, pages), [{ date: '2026-12-02', amount: 1 }]);
});

test('entriesFor counts a boolean habit at most once a day', () => {
    const pages = [page('2026-12-01'), page('2026-12-02')];
    const blocks = [block('a', '2026-12-01', '= read'), block('b', '2026-12-01', '= read'), block('c', '2026-12-02', '= read')];
    assert.deepEqual(entriesFor(habit('read', 'boolean'), blocks, pages), [{ date: '2026-12-01', amount: 1 }, { date: '2026-12-02', amount: 1 }]);
});

test('entriesFor takes the first value of a habit with one param, and the product when it has several or charts volume', () => {
    const pages = [page('2026-12-01')];
    const blocks = [block('a', '2026-12-01', '= lift 60x10')];
    assert.deepEqual(entriesFor(habit('lift', 'quantified', flat), blocks, pages), [{ date: '2026-12-01', amount: 60 }]);
    assert.deepEqual(entriesFor(habit('lift', 'quantified', flat, 'volume'), blocks, pages), [{ date: '2026-12-01', amount: 600 }]);
    assert.deepEqual(entriesFor(habit('lift', 'quantified', pair), blocks, pages), [{ date: '2026-12-01', amount: 600 }]);
});

test('entriesFor counts an entry on another page on the local day the block was created', () => {
    const pages = [page('2026-12-01'), page('notes')];
    const blocks = [
        block('a', 'notes', '= water 100', false, new Date(2026, 11, 5, 23, 30).toISOString()),
        block('b', 'notes', '= water 100', true, new Date(2026, 11, 5, 9).toISOString()),
        block('c', '2026-12-01', '= water 50', false, new Date(2026, 11, 9, 9).toISOString()),
    ];
    assert.deepEqual(entriesFor(habit('water', 'quantified', flat), blocks, pages), [{ date: '2026-12-05', amount: 100 }, { date: '2026-12-01', amount: 50 }]);
});

test('three = water 250 entries on one day give 750 for that day, and 60x10 gives 600', () => {
    const pages = [page('2026-12-01')];
    const blocks = ['a', 'b', 'c'].map(id => block(id, '2026-12-01', '= water 250')).concat(block('d', '2026-12-01', '= workout 60x10'));
    const range = { from: '2026-12-01', to: '2026-12-01' };
    assert.deepEqual(series(entriesFor(habit('water', 'quantified', flat), blocks, pages), 'day', range), [{ label: '2026-12-01', value: 750 }]);
    assert.deepEqual(series(entriesFor(habit('workout', 'quantified', pair), blocks, pages), 'day', range), [{ label: '2026-12-01', value: 600 }]);
});

const water = [
    { date: '2026-12-01', amount: 250 },
    { date: '2026-12-01', amount: 250 },
    { date: '2026-12-01', amount: 250 },
    { date: '2026-12-03', amount: 700 },
    { date: '2026-12-09', amount: 140 },
];

test('series by day sums each day of the range, with 0 for a day without entries', () => {
    assert.deepEqual(series(water, 'day', { from: '2026-12-01', to: '2026-12-04' }), [
        { label: '2026-12-01', value: 750 },
        { label: '2026-12-02', value: 0 },
        { label: '2026-12-03', value: 700 },
        { label: '2026-12-04', value: 0 },
    ]);
});

test('series by week averages over the 7 days of an ISO week, counting missing days as 0', () => {
    assert.deepEqual(series(water, 'week', { from: '2026-11-30', to: '2026-12-13' }), [
        { label: '2026-11-30', value: 1450 / 7 },
        { label: '2026-12-07', value: 20 },
    ]);
});

test('series by week averages a partial week over the days inside the range only', () => {
    assert.deepEqual(series(water, 'week', { from: '2026-12-02', to: '2026-12-04' }), [{ label: '2026-11-30', value: 700 / 3 }]);
});

test('series by month averages over the days of the month inside the range', () => {
    assert.deepEqual(series(water, 'month', { from: '2026-11-15', to: '2026-12-10' }), [
        { label: '2026-11', value: 0 },
        { label: '2026-12', value: 1590 / 10 },
    ]);
    assert.deepEqual(series(water, 'month', { from: '2026-12-01', to: '2026-12-31' }), [{ label: '2026-12', value: 1590 / 31 }]);
});

const on = (...dates) => dates.map(date => ({ date, amount: 1 }));

test('streaks count consecutive days with an entry, however many entries a day has', () => {
    const entries = on('2026-12-08', '2026-12-09', '2026-12-09', '2026-12-10');
    assert.deepEqual(streaks(entries, '2026-12-10'), { current: 3, best: 3 });
});

test('the current streak may end yesterday', () => {
    assert.deepEqual(streaks(on('2026-12-07', '2026-12-08', '2026-12-09'), '2026-12-10'), { current: 3, best: 3 });
});

test('a gap of a whole day ends the current streak, and the best streak is kept', () => {
    const entries = on('2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-08', '2026-12-09');
    assert.deepEqual(streaks(entries, '2026-12-10'), { current: 2, best: 4 });
    assert.deepEqual(streaks(entries, '2026-12-11'), { current: 0, best: 4 });
});

test('streaks cross month and year ends and are 0 without entries', () => {
    assert.deepEqual(streaks(on('2026-12-30', '2026-12-31', '2027-01-01'), '2027-01-01'), { current: 3, best: 3 });
    assert.deepEqual(streaks([], '2026-12-10'), { current: 0, best: 0 });
});
