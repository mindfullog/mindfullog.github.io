import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reviewStats, reviewRange } from '../src/review.js';

const at = ms => `${String(ms).padStart(13, '0')}-0000-test`;
const local = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const page = (title, kind, createdAt = '2026-12-01T12:00:00') => ({ id: `page:${title}`, type: 'page', hlc: at(1), base: null, deleted: false, data: { title, kind, createdAt } });
const named = (title, createdAt) => page(title, 'named', createdAt);
const journal = title => page(title, 'journal');
const block = (id, title, text, extra = {}, hlc = at(1)) => ({ id, type: 'block', hlc, base: null, deleted: false, data: { pageId: `page:${title}`, parentId: null, order: 'n', text, createdAt: '2026-12-01T12:00:00', ...extra } });
const range = { from: '2026-12-07', to: '2026-12-13', today: '2026-12-10' };

test('reviewRange gives the Monday to Sunday week and the calendar month of a day', () => {
    assert.deepEqual(reviewRange('week', '2026-12-10'), { from: '2026-12-07', to: '2026-12-13' });
    assert.deepEqual(reviewRange('week', '2026-12-13'), { from: '2026-12-07', to: '2026-12-13' });
    assert.deepEqual(reviewRange('month', '2026-02-10'), { from: '2026-02-01', to: '2026-02-28' });
});

test('tasks completed are x blocks whose stateAt, else last edit, falls in the period', () => {
    const records = [
        journal('2026-12-08'),
        block('a', '2026-12-08', 'x in', { stateAt: new Date(2026, 11, 9, 10).toISOString() }),
        block('b', '2026-12-08', 'x out', { stateAt: new Date(2026, 11, 20, 10).toISOString() }),
        block('c', '2026-12-08', 'x no stateAt in', {}, at(local(2026, 12, 8))),
        block('d', '2026-12-08', 'x no stateAt out', {}, at(local(2026, 11, 8))),
        block('e', '2026-12-08', '. open', { stateAt: new Date(2026, 11, 9).toISOString() }),
        { ...block('f', '2026-12-08', 'x deleted', { stateAt: new Date(2026, 11, 9).toISOString() }), deleted: true },
    ];
    assert.equal(reviewStats(records, range).tasksDone, 2);
});

test('blocks migrated count by > and the same time rule', () => {
    const records = [
        block('a', '2026-12-08', '> moved', { stateAt: new Date(2026, 11, 9).toISOString() }),
        block('b', '2026-12-08', '> old', { stateAt: new Date(2026, 10, 9).toISOString() }),
    ];
    assert.equal(reviewStats(records, range).migrated, 1);
});

test('journal days counts journal pages in range with a live block', () => {
    const records = [
        journal('2026-12-08'), journal('2026-12-09'), journal('2026-12-01'), named('notes', '2026-12-08T10:00:00'),
        block('a', '2026-12-08', 'hi'),
        block('b', '2026-12-01', 'out of range'),
        { ...block('c', '2026-12-09', 'gone'), deleted: true },
        block('d', 'notes', 'not a journal'),
    ];
    assert.equal(reviewStats(records, range).journalDays, 1);
});

test('pages created counts named pages created in the period', () => {
    const records = [
        named('in', '2026-12-08T10:00:00'), named('out', '2026-11-08T10:00:00'), journal('2026-12-08'),
        { ...named('gone', '2026-12-09T10:00:00'), deleted: true },
    ];
    assert.equal(reviewStats(records, range).pagesCreated, 1);
});

test('top tags, contexts and projects count blocks created in the period, most used first, at most 10', () => {
    const inRange = { createdAt: '2026-12-09T10:00:00' };
    const records = [
        block('a', '2026-12-09', 'x #zen @home +app', inRange),
        block('b', '2026-12-09', '- #zen #[[big idea]] @home', inRange),
        block('c', '2026-12-09', '- #zen +app [[plain]]', inRange),
        block('d', '2026-12-09', '- #old @away', { createdAt: '2026-11-09T10:00:00' }),
        ...Array.from({ length: 12 }, (_, i) => block(`t${i}`, '2026-12-09', `- #t${String(i).padStart(2, '0')}`, inRange)),
    ];
    const stats = reviewStats(records, range);
    assert.deepEqual(stats.tags.slice(0, 2), [{ name: '#zen', count: 3 }, { name: '#big idea', count: 1 }]);
    assert.equal(stats.tags.length, 10);
    assert.deepEqual(stats.contexts, [{ name: '@home', count: 2 }]);
    assert.deepEqual(stats.projects, [{ name: '+app', count: 2 }]);
});

test('habits give days done in the period of the days elapsed, and the streaks', () => {
    const records = [
        page('habits/read', 'named'), block('h', 'habits/read', 'type:: boolean\nparams::\ngoal::'),
        journal('2026-12-07'), journal('2026-12-08'), journal('2026-12-09'), journal('2026-12-01'),
        block('a', '2026-12-07', '= read'), block('b', '2026-12-08', '= read'), block('c', '2026-12-09', '= read'), block('d', '2026-12-01', '= read'),
    ];
    assert.deepEqual(reviewStats(records, range).habits, [{ name: 'read', days: 3, of: 4, current: 3, best: 3 }]);
});
