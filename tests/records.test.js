import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    ulid, normaliseTitle, pageId, pageKind, journalTitle,
    newPage, newBlock, editRecord, deleteRecord, validate, orderBetween,
} from '../src/records.js';

const H1 = '0000000001000-0000-dev1';
const H2 = '0000000002000-0000-dev1';
const H3 = '0000000003000-0000-dev2';

const CROCKFORD = /^[0-9A-HJKMNP-TV-Z]{26}$/;

test('ulid is 26 Crockford base32 characters', () => {
    assert.match(ulid(), CROCKFORD);
    assert.match(ulid(1700000000000, () => 0.5), CROCKFORD);
});

test('ulid encodes time in the first 10 characters and randomness in the last 16', () => {
    assert.equal(ulid(0, () => 0), '00000000000000000000000000');
    assert.equal(ulid(1, () => 0), '00000000010000000000000000');
    assert.equal(ulid(32, () => 0), '00000000100000000000000000');
    assert.equal(ulid(0, () => 0.999999), '0000000000ZZZZZZZZZZZZZZZZ');
});

test('ulid sorts by time, whatever the randomness', () => {
    const earlier = ulid(1700000000000, () => 0.999999);
    const later = ulid(1700000000001, () => 0);
    assert.ok(earlier < later);
});

test('normaliseTitle lower-cases, collapses whitespace and trims', () => {
    assert.equal(normaliseTitle('  Reading   /  Books\t'), 'reading / books');
    assert.equal(normaliseTitle('Line\n  Two'), 'line two');
    assert.equal(normaliseTitle('2026-12-09'), '2026-12-09');
});

test('pageKind tells journal days, months and future years from named pages', () => {
    assert.equal(pageKind('2026-06-14'), 'journal');
    assert.equal(pageKind('2026-06'), 'month');
    assert.equal(pageKind('future/2027'), 'future');
    assert.equal(pageKind('Future/2027'), 'future');
    for (const title of ['reading/books', '2026-13', '2026-02-30', 'future/27', 'future/2027/x', 'idea']) {
        assert.equal(pageKind(title), 'named', title);
    }
});

test('pageId prefixes the normalised title, so differently typed titles converge', () => {
    assert.equal(pageId('Reading/Books'), 'page:reading/books');
    assert.equal(pageId('  READING/books '), pageId('reading/books'));
    assert.equal(pageId('My  Page'), 'page:my page');
});

test('journalTitle is the local calendar date as YYYY-MM-DD', () => {
    assert.equal(journalTitle(new Date(2026, 11, 9, 23, 59, 59)), '2026-12-09');
    assert.equal(journalTitle(new Date(2026, 0, 5, 0, 0, 0)), '2026-01-05');
});

test('newPage builds the full envelope with a deterministic id', () => {
    const page = newPage({ title: 'Reading/Books', kind: 'named', createdAt: '2026-12-09T10:00:00.000Z' }, H1);
    assert.deepEqual(page, {
        id: 'page:reading/books',
        type: 'page',
        hlc: H1,
        base: null,
        deleted: false,
        data: { title: 'Reading/Books', kind: 'named', createdAt: '2026-12-09T10:00:00.000Z' },
    });
});

test('newBlock builds the full envelope with a ULID id', () => {
    const block = newBlock({
        pageId: 'page:2026-12-09', parentId: null, order: 'm', text: '. buy milk', createdAt: '2026-12-09T10:00:00.000Z',
    }, H1);
    assert.match(block.id, CROCKFORD);
    assert.deepEqual({ ...block, id: undefined }, {
        id: undefined,
        type: 'block',
        hlc: H1,
        base: null,
        deleted: false,
        data: {
            pageId: 'page:2026-12-09', parentId: null, order: 'm', text: '. buy milk', createdAt: '2026-12-09T10:00:00.000Z',
        },
    });
});

test('newBlock gives distinct ids to blocks created with the same hlc', () => {
    const args = { pageId: 'page:x', parentId: null, order: 'm', text: 'a', createdAt: 'c' };
    assert.notEqual(newBlock(args, H1).id, newBlock(args, H1).id);
});

test('newBlock keeps an id chosen beforehand', () => {
    const block = newBlock({ id: 'CHOSEN', pageId: 'page:x', parentId: null, order: 'm', text: 'a', createdAt: 'c' }, H1);
    assert.equal(block.id, 'CHOSEN');
    assert.equal(validate(block), block);
});

test('editRecord returns a new version with base set to the previous hlc and the patch merged', () => {
    const block = newBlock({ pageId: 'page:x', parentId: null, order: 'm', text: 'a', createdAt: 'c' }, H1);
    const edited = editRecord(block, { text: 'b' }, H2);
    assert.equal(edited.id, block.id);
    assert.equal(edited.hlc, H2);
    assert.equal(edited.base, H1);
    assert.equal(edited.deleted, false);
    assert.deepEqual(edited.data, { ...block.data, text: 'b' });
    assert.equal(block.data.text, 'a');
    assert.equal(block.hlc, H1);
    const again = editRecord(edited, { order: 'n' }, H3);
    assert.equal(again.base, H2);
});

test('editing the date phrase of a block clears its dateOverride, and editing other text keeps it', () => {
    const base = newBlock({ pageId: 'page:x', parentId: null, order: 'm', text: '. march planning', createdAt: 'c' }, H1);
    const removed = editRecord(base, { dateOverride: false }, H2);
    assert.equal(removed.data.dateOverride, false);
    assert.equal(editRecord(removed, { text: '. march planning and more' }, H3).data.dateOverride, false);
    assert.equal(editRecord(removed, { text: 'x march planning' }, H3).data.dateOverride, false);
    assert.equal(editRecord(removed, { order: 'n' }, H3).data.dateOverride, false);
    assert.ok(!('dateOverride' in editRecord(removed, { text: '. mar planning' }, H3).data));
    assert.ok(!('dateOverride' in editRecord(removed, { text: '. planning' }, H3).data));

    const moved = editRecord(base, { dateOverride: '2027-03-20' }, H2);
    assert.equal(editRecord(moved, { text: '. march planning!' }, H3).data.dateOverride, '2027-03-20');
    assert.ok(!('dateOverride' in editRecord(moved, { text: '. april planning' }, H3).data));
});

test('editing only the time of a block keeps its dateOverride, and changing the date phrase clears it', () => {
    const dated = newBlock({ pageId: 'page:x', parentId: null, order: 'm', text: 'o fri 14:30 dentist', createdAt: 'c' }, H1);
    const moved = editRecord(dated, { dateOverride: '2026-12-18' }, H2);
    assert.equal(editRecord(moved, { text: 'o fri 15:00 dentist' }, H3).data.dateOverride, '2026-12-18');
    assert.equal(editRecord(moved, { text: 'o fri dentist' }, H3).data.dateOverride, '2026-12-18');
    assert.ok(!('dateOverride' in editRecord(moved, { text: 'o mon 14:30 dentist' }, H3).data));
    const timed = editRecord(newBlock({ pageId: 'page:x', parentId: null, order: 'm', text: 'o 14:30 dentist', createdAt: 'c' }, H1), { dateOverride: '2026-12-18' }, H2);
    assert.equal(editRecord(timed, { text: 'o 15:00 dentist' }, H3).data.dateOverride, '2026-12-18');
});

test('an edit that sets a new dateOverride together with new text keeps it', () => {
    const block = newBlock({ pageId: 'page:x', parentId: null, order: 'm', text: '. march planning', createdAt: 'c' }, H1);
    assert.equal(editRecord(block, { text: '. april planning', dateOverride: '2027-04-02' }, H2).data.dateOverride, '2027-04-02');
});

test('deleteRecord returns a tombstone with empty data and base set to the previous hlc', () => {
    const block = newBlock({ pageId: 'page:x', parentId: null, order: 'm', text: 'a', createdAt: 'c' }, H1);
    const tomb = deleteRecord(block, H2);
    assert.deepEqual(tomb, { id: block.id, type: 'block', hlc: H2, base: H1, deleted: true, data: {} });
    assert.equal(block.deleted, false);
});

const goodPage = () => newPage({ title: 'Inbox', kind: 'named', createdAt: 'c' }, H1);
const goodBlock = () => newBlock({ pageId: 'page:inbox', parentId: null, order: 'm', text: 'a', createdAt: 'c' }, H1);

test('validate accepts well-formed pages, blocks, edits and tombstones', () => {
    validate(goodPage());
    validate(goodBlock());
    validate(editRecord(goodBlock(), { text: 'b' }, H2));
    validate(deleteRecord(goodBlock(), H2));
    validate(deleteRecord(goodPage(), H2));
    validate({ ...goodBlock(), data: { ...goodBlock().data, parentId: 'ABC' } });
});

test('validate rejects a bad envelope', () => {
    const bad = (patch) => assert.throws(() => validate({ ...goodBlock(), ...patch }), Error);
    assert.throws(() => validate(null), Error);
    assert.throws(() => validate('block'), Error);
    bad({ id: '' });
    bad({ id: 5 });
    bad({ type: 'task' });
    bad({ type: undefined });
    bad({ hlc: '1000-0-dev1' });
    bad({ hlc: undefined });
    bad({ base: 'nope' });
    bad({ base: undefined });
    bad({ deleted: 'no' });
    bad({ data: null });
    bad({ data: 'x' });
});

test('validate requires a tombstone to have empty data', () => {
    assert.throws(() => validate({ ...deleteRecord(goodBlock(), H2), data: { text: 'a' } }), Error);
});

test('validate rejects a block with a missing or mistyped data field', () => {
    for (const field of ['pageId', 'order', 'text', 'createdAt', 'parentId']) {
        const block = goodBlock();
        delete block.data[field];
        assert.throws(() => validate(block), Error, `missing ${field}`);
    }
    const wrong = (patch) => assert.throws(() => validate({ ...goodBlock(), data: { ...goodBlock().data, ...patch } }), Error);
    wrong({ text: 5 });
    wrong({ order: null });
    wrong({ parentId: 7 });
    wrong({ pageId: '' });
});

test('validate accepts empty block text but rejects a bad page', () => {
    validate({ ...goodBlock(), data: { ...goodBlock().data, text: '' } });
    for (const field of ['title', 'kind', 'createdAt']) {
        const page = goodPage();
        delete page.data[field];
        assert.throws(() => validate(page), Error, `missing ${field}`);
    }
    assert.throws(() => validate({ ...goodPage(), data: { ...goodPage().data, kind: 'weird' } }), Error);
    for (const kind of ['journal', 'month', 'future', 'named']) {
        validate({ ...goodPage(), data: { ...goodPage().data, kind } });
    }
});

function assertStrictlyIncreasing(orders) {
    for (let i = 0; i < orders.length - 1; i++) {
        assert.ok(orders[i] < orders[i + 1], `${orders[i]} should sort before ${orders[i + 1]}`);
    }
}

test('orderBetween returns a usable first order when there are no neighbours', () => {
    const first = orderBetween(null, null);
    assert.equal(typeof first, 'string');
    assert.ok(first.length > 0);
});

test('orderBetween returns a string strictly between two orders', () => {
    for (const [a, b] of [['n', 'u'], ['n', 'o'], ['b', 'c'], ['an', 'ao'], ['n', 'nb'], ['z', 'zz'], ['ab', 'b']]) {
        const mid = orderBetween(a, b);
        assertStrictlyIncreasing([a, mid, b]);
    }
});

test('orderBetween handles a missing neighbour on either side', () => {
    assertStrictlyIncreasing(['', orderBetween(null, 'ab'), 'ab']);
    assertStrictlyIncreasing(['', orderBetween(null, 'b'), 'b']);
    assertStrictlyIncreasing(['zz', orderBetween('zz', null)]);
    assertStrictlyIncreasing(['n', orderBetween('n', null)]);
});

test('orderBetween never produces a key ending in the lowest digit, so room always remains', () => {
    let key = orderBetween(null, null);
    for (let i = 0; i < 100; i++) {
        key = orderBetween(null, key);
        assert.doesNotMatch(key, /a$/);
    }
});

test('orderBetween supports repeated appends', () => {
    const orders = [orderBetween(null, null)];
    for (let i = 0; i < 200; i++) orders.push(orderBetween(orders[orders.length - 1], null));
    assertStrictlyIncreasing(orders);
});

test('orderBetween supports repeated prepends', () => {
    const orders = [orderBetween(null, null)];
    for (let i = 0; i < 200; i++) orders.unshift(orderBetween(null, orders[0]));
    assertStrictlyIncreasing(orders);
});

test('orderBetween supports repeated inserts after the same block (Enter in the middle of a list)', () => {
    const first = orderBetween(null, null);
    const last = orderBetween(first, null);
    const inserted = [];
    for (let i = 0; i < 200; i++) inserted.unshift(orderBetween(first, inserted[0] ?? last));
    assertStrictlyIncreasing([first, ...inserted, last]);
});

test('orderBetween keeps a list sorted and unique under 1000 pseudo-random inserts', () => {
    let seed = 12345;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const list = [];
    for (let n = 0; n < 1000; n++) {
        const pos = Math.floor(rand() * (list.length + 1));
        list.splice(pos, 0, orderBetween(list[pos - 1] ?? null, list[pos] ?? null));
    }
    assertStrictlyIncreasing(list);
});

test('orderBetween throws when the bounds are not in order', () => {
    assert.throws(() => orderBetween('n', 'n'), Error);
    assert.throws(() => orderBetween('u', 'n'), Error);
});

test('ulid draws each random character separately', () => {
    const values = [0, 1 / 32, 2 / 32, 3 / 32];
    let i = 0;
    const id = ulid(0, () => values[i++ % values.length]);
    assert.equal(id.slice(10, 14), '0123');
    assert.equal(id.slice(14, 18), '0123');
});
