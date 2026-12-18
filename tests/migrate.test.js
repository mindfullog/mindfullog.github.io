import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openFromEarlier, migratePlan, signifierPlan, endOrder, previousMonth } from '../src/migrate.js';

let n = 0;
const tick = () => `${String(1000 + ++n).padStart(13, '0')}-0000-dev`;
const now = new Date(2026, 11, 9, 10, 0);
const page = (title, kind = 'journal') => ({ id: `page:${title}`, type: 'page', hlc: tick(), deleted: false, data: { title, kind, createdAt: now.toISOString() } });
const block = (id, title, text, order = 'n', parentId = null) => ({ id, type: 'block', hlc: tick(), deleted: false, data: { pageId: `page:${title}`, parentId, order, text, createdAt: now.toISOString() } });
const journalBefore = today => p => p.data.kind === 'journal' && p.data.title < today;

test('openFromEarlier lists open tasks on accepted pages, not under an open task', () => {
    const pages = [page('2026-12-08'), page('2026-12-09'), page('2026-12-07'), page('ideas', 'named')];
    const blocks = [
        block('a', '2026-12-08', '. pay rent', 'b'),
        block('a1', '2026-12-08', '. find cheque', 'b', 'a'),
        block('b', '2026-12-08', 'x done', 'c'),
        block('b1', '2026-12-08', '. under done', 'b', 'b'),
        block('c', '2026-12-07', '* . older', 'b'),
        block('d', '2026-12-09', '. today', 'b'),
        block('e', 'ideas', '. named', 'b'),
    ];
    const ids = openFromEarlier(blocks, pages, journalBefore('2026-12-09'), null, now).map(item => item.block.id);
    assert.deepEqual(ids, ['c', 'a', 'b1']);
    assert.deepEqual(openFromEarlier(blocks, pages, journalBefore('2026-12-09'), 'b', now).map(item => item.block.id), ['c', 'a', 'b']);
});

test('openFromEarlier hides today/future-dated tasks and their children, and keeps overdue . and < tasks', () => {
    const pages = [page('2026-12-07'), page('2026-12-08'), page('2026-12-09')];
    const blocks = [
        block('undated', '2026-12-08', '. undated task', 'a'),
        block('overdueDot', '2026-12-07', '. 2026-12-08 overdue dot', 'b'),
        block('overdueSched', '2026-12-07', '< 2026-12-08 overdue sched', 'c'),
        block('overdueMonth', '2026-12-07', '. 2026-11 past month', 'd'),
        block('todayDot', '2026-12-08', '. 2026-12-09 due today', 'e'),
        block('futureDot', '2026-12-08', '. 2026-12-25 future task', 'f'),
        block('futureChild', '2026-12-08', '. child of future', 'b', 'futureDot'),
        block('futureSched', '2026-12-08', '< 2026-12-25 future sched', 'g'),
        block('thisMonth', '2026-12-08', '. 2026-12 this month', 'h'),
        block('thisYear', '2026-12-08', '. 2026 this year', 'i'),
        block('untyped', '2026-12-08', 'just a note', 'j'),
        block('dashNote', '2026-12-08', '- dash note', 'k'),
    ];
    const ids = openFromEarlier(blocks, pages, journalBefore('2026-12-09'), null, now).map(item => item.block.id);
    assert.deepEqual(ids, ['overdueDot', 'overdueSched', 'overdueMonth', 'undated']);
});

test('migratePlan marks the task and its open subtasks migrated and copies them with their nesting', () => {
    const outline = [
        block('t', '2026-12-08', '* . 2026-12-20 pay rent', 'b'),
        block('open', '2026-12-08', '. open child', 'b', 't'),
        block('done', '2026-12-08', 'x done child', 'c', 't'),
        block('note', '2026-12-08', 'a note', 'd', 't'),
        block('grand', '2026-12-08', '. under note', 'b', 'note'),
        block('deep', '2026-12-08', '. under open', 'b', 'open'),
    ];
    const changes = migratePlan(outline, 't', { pageId: 'page:2026-12-09', order: 'x' }, { tick, now });
    const edited = changes.filter(([before]) => before).map(([before, after]) => [before.id, after.data.text, after.data.stateAt]);
    assert.deepEqual(edited.map(([id, text]) => [id, text]), [
        ['t', '* > 2026-12-20 pay rent'],
        ['open', '> open child'],
        ['deep', '> under open'],
        ['grand', '> under note'],
    ]);
    assert.ok(edited.every(([, , stateAt]) => stateAt === now.toISOString()));
    const created = changes.filter(([before]) => !before).map(([, after]) => after);
    assert.deepEqual(created.map(record => record.data.text), ['* . 2026-12-20 pay rent', '. open child', '. under open', '. under note']);
    assert.ok(created.every(record => record.data.pageId === 'page:2026-12-09'));
    const [root, child, deep, grand] = created;
    assert.deepEqual([root.data.parentId, root.data.order], [null, 'x']);
    assert.equal(child.data.parentId, root.id);
    assert.equal(deep.data.parentId, child.id);
    assert.equal(grand.data.parentId, root.id);
    assert.ok(child.data.order < grand.data.order);
});

test('signifierPlan rewrites only the signifier', () => {
    const record = block('t', '2026-12-08', '* . 2027 Mar call bank');
    assert.equal(signifierPlan(record, '<', { tick, now })[0][1].data.text, '* < 2027 Mar call bank');
    assert.equal(signifierPlan(record, '~', { tick, now })[0][1].data.text, '* ~ 2027 Mar call bank');
    assert.equal(signifierPlan(block('u', '2026-12-08', 'call mum'), '.', { tick, now })[0][1].data.text, '. call mum');
});

test('endOrder and previousMonth', () => {
    assert.ok(endOrder([block('a', 'x', 'a', 'n'), block('b', 'x', 'b', 'b', 'a')]) > 'n');
    assert.equal(previousMonth('2027-01'), '2026-12');
    assert.equal(previousMonth('2026-12'), '2026-11');
});

test('migratePlan keeps the resolved date, migrates < tasks, and refuses non-task blocks', () => {
    const written = { ...block('r', '2026-12-01', '. +7d pay rent'), data: { ...block('r', '2026-12-01', '. +7d pay rent').data, createdAt: new Date(2026, 11, 1, 9).toISOString() } };
    const [, [, copy]] = migratePlan([written], 'r', { pageId: 'page:2026-12-09', order: 'x' }, { tick, now });
    assert.equal(copy.data.dateOverride, '2026-12-08');
    const [, [, schedCopy]] = migratePlan([block('s', '2026-12-07', '< 2026-12-08 call')], 's', { pageId: 'page:2026-12-09', order: 'x' }, { tick, now });
    assert.equal(schedCopy.data.text, '. 2026-12-08 call');
    assert.deepEqual(migratePlan([block('n', '2026-12-08', '- a note')], 'n', { pageId: 'p', order: 'x' }, { tick, now }), []);
    assert.ok(endOrder([]) > 'n');
});
