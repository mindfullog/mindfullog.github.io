import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openFromEarlier, untypedRecent, migratePlan, signifierPlan, keepPlan, endOrder, previousMonth } from '../src/migrate.js';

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
    const ids = openFromEarlier(blocks, pages, journalBefore('2026-12-09')).map(item => item.block.id);
    assert.deepEqual(ids, ['c', 'a', 'b1']);
    assert.deepEqual(openFromEarlier(blocks, pages, journalBefore('2026-12-09'), 'b').map(item => item.block.id), ['c', 'a', 'b']);
});

test('untypedRecent lists top-level untyped blocks of the last 7 days', () => {
    const pages = [page('2026-12-01'), page('2026-12-02'), page('2026-12-06'), page('2026-12-09')];
    const blocks = [
        block('old', '2026-12-01', 'too old'),
        block('edge', '2026-12-02', 'seven days ago'),
        block('u', '2026-12-06', 'call mum', 'b'),
        block('child', '2026-12-06', 'nested', 'b', 'u'),
        block('note', '2026-12-06', '- typed note', 'c'),
        block('star', '2026-12-06', '* starred', 'd'),
        block('task', '2026-12-06', '. task', 'e'),
        block('empty', '2026-12-06', ' ', 'f'),
        block('today', '2026-12-09', 'today'),
    ];
    assert.deepEqual(untypedRecent(blocks, pages, '2026-12-09').map(item => item.block.id), ['edge', 'u', 'star']);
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

test('signifierPlan and keepPlan rewrite only the signifier', () => {
    const record = block('t', '2026-12-08', '* . 2027 Mar call bank');
    assert.equal(signifierPlan(record, '<', { tick, now })[0][1].data.text, '* < 2027 Mar call bank');
    assert.equal(signifierPlan(record, '~', { tick, now })[0][1].data.text, '* ~ 2027 Mar call bank');
    assert.equal(signifierPlan(block('u', '2026-12-08', 'call mum'), '.', { tick, now })[0][1].data.text, '. call mum');
    assert.equal(keepPlan(block('u', '2026-12-08', 'call mum'), { tick })[0][1].data.text, '- call mum');
    assert.equal(keepPlan(block('u', '2026-12-08', '* starred'), { tick })[0][1].data.text, '* - starred');
});

test('endOrder and previousMonth', () => {
    assert.ok(endOrder([block('a', 'x', 'a', 'n'), block('b', 'x', 'b', 'b', 'a')]) > 'n');
    assert.equal(previousMonth('2027-01'), '2026-12');
    assert.equal(previousMonth('2026-12'), '2026-11');
});

test('migratePlan keeps the resolved date and refuses a block that is not an open task', () => {
    const written = { ...block('r', '2026-12-01', '. +7d pay rent'), data: { ...block('r', '2026-12-01', '. +7d pay rent').data, createdAt: new Date(2026, 11, 1, 9).toISOString() } };
    const [, [, copy]] = migratePlan([written], 'r', { pageId: 'page:2026-12-09', order: 'x' }, { tick, now });
    assert.equal(copy.data.dateOverride, '2026-12-08');
    assert.deepEqual(migratePlan([block('s', '2026-12-08', '< 2027 Mar call')], 's', { pageId: 'p', order: 'x' }, { tick, now }), []);
    assert.ok(endOrder([]) > 'n');
});
