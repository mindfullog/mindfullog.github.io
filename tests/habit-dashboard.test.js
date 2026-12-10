import { test } from 'node:test';
import assert from 'node:assert/strict';
import { habitDashboard } from '../src/habit-dashboard.js';

const HLC = '0000000001000-0000-test';
const page = title => ({ id: `page:${title}`, type: 'page', hlc: HLC, base: null, deleted: false, data: { title, kind: title.startsWith('20') ? 'journal' : 'named', createdAt: 'x' } });
const block = (id, title, text, order = 'n') => ({ id, type: 'block', hlc: HLC, base: null, deleted: false, data: { pageId: `page:${title}`, parentId: null, order, text, createdAt: 'x' } });

const pages = [page('habits/water'), page('habits/read'), page('2026-12-08'), page('2026-12-09')];
const blocks = [
    block('w', 'habits/water', 'type:: quantified\nparams:: ml\ngoal:: 2000'),
    block('r', 'habits/read', 'type:: boolean'),
    block('1', '2026-12-09', '= water 250', 'a'),
    block('2', '2026-12-09', '= water 250', 'b'),
    block('3', '2026-12-09', '= water 250', 'c'),
    block('4', '2026-12-08', '= read'),
    block('5', '2026-12-09', '= read', 'd'),
];

test('each habit gets a card with its page link, goal, streaks and the day series ending today', () => {
    const cards = habitDashboard(blocks, pages, '2026-12-09', 'day');
    assert.deepEqual(cards.map(card => card.name), ['read', 'water']);
    const water = cards[1];
    assert.equal(water.href, '#/page/habits/water');
    assert.equal(water.goal, 2000);
    assert.deepEqual(water.streaks, { current: 1, best: 1 });
    assert.equal(water.labels.length, 14);
    assert.equal(water.labels.at(-1), '2026-12-09');
    assert.equal(water.labels[0], '2026-11-26');
    assert.equal(water.values.at(-1), 750);
    assert.equal(water.values.at(-2), 0);
    assert.equal(cards[0].goal, null);
    assert.deepEqual(cards[0].streaks, { current: 2, best: 2 });
});

test('the week scale covers the last 12 weeks, as averages per day', () => {
    const [, water] = habitDashboard(blocks, pages, '2026-12-09', 'week');
    assert.equal(water.labels.length, 12);
    assert.equal(water.labels.at(-1), '2026-12-07');
    assert.equal(water.labels[0], '2026-09-21');
    assert.equal(water.values.at(-1), 750 / 3);
});

test('the month scale covers the last 12 months, as averages per day', () => {
    const [, water] = habitDashboard(blocks, pages, '2026-12-09', 'month');
    assert.equal(water.labels.length, 12);
    assert.equal(water.labels[0], '2026-01');
    assert.equal(water.labels.at(-1), '2026-12');
    assert.equal(water.values.at(-1), 750 / 9);
});

test('no habit pages give no cards', () => {
    assert.deepEqual(habitDashboard([], [], '2026-12-09', 'day'), []);
});
