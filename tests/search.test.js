import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSearch } from '../src/search.js';

const page = (title, hlc = '0000000000001-0000-a', deleted = false) => ({ id: `page:${title.toLowerCase()}`, type: 'page', hlc, deleted, data: deleted ? {} : { title } });
const block = (id, text, pageId = 'page:2026-12-09', hlc = '0000000000001-0000-a', deleted = false) => ({ id, type: 'block', hlc, deleted, data: deleted ? {} : { pageId, text } });

function loaded(records) {
    const index = createSearch();
    records.forEach(record => index.upsert(record));
    return index;
}

test('pages finds a page by the start of any word of its title', () => {
    const index = loaded([page('reading/books'), page('gym'), page('Weekly review')]);
    assert.deepEqual(index.pages('read').map(found => found.title), ['reading/books']);
    assert.deepEqual(index.pages('books').map(found => found.title), ['reading/books']);
    assert.deepEqual(index.pages('rev').map(found => found.title), ['Weekly review']);
});

test('pages needs every word of the query and ignores case', () => {
    const index = loaded([page('reading/books'), page('reading/papers')]);
    assert.deepEqual(index.pages('READING/bo').map(found => found.title), ['reading/books']);
    assert.deepEqual(index.pages('reading').map(found => found.title).sort(), ['reading/books', 'reading/papers']);
});

test('pages tolerates a typo', () => {
    const index = loaded([page('reading/books')]);
    assert.deepEqual(index.pages('readng').map(found => found.title), ['reading/books']);
});

test('pages returns nothing for an empty query or no match, and caps the count', () => {
    const index = loaded([page('alpha one'), page('alpha two'), page('alpha three')]);
    assert.deepEqual(index.pages(''), []);
    assert.deepEqual(index.pages('zzzzz'), []);
    assert.equal(index.pages('alpha', { limit: 2 }).length, 2);
});

test('pages returns the page id with the title, and never a block', () => {
    const index = loaded([page('dune notes'), block('B1', 'dune is long')]);
    assert.deepEqual(index.pages('dune'), [{ id: 'page:dune notes', title: 'dune notes' }]);
});

test('blocks finds block text, without its signifier, and reports the page it is on', () => {
    const index = loaded([block('B1', '. buy oat milk', 'page:2026-12-09'), block('B2', 'Dune [[reading/books]]', 'page:2026-12-08')]);
    assert.deepEqual(index.blocks('oat'), [{ id: 'B1', pageId: 'page:2026-12-09', text: '. buy oat milk' }]);
    assert.deepEqual(index.blocks('dune').map(found => found.id), ['B2']);
    assert.deepEqual(index.blocks('milk').map(found => found.id), ['B1']);
});

test('upsert of a newer version replaces the old text', () => {
    const index = loaded([block('B1', 'first draft', 'page:p', '0000000000001-0000-a')]);
    index.upsert(block('B1', 'final copy', 'page:p', '0000000000002-0000-a'));
    assert.deepEqual(index.blocks('draft'), []);
    assert.deepEqual(index.blocks('final').map(found => found.id), ['B1']);
});

test('upsert of an older version than the one indexed changes nothing', () => {
    const index = loaded([block('B1', 'newer', 'page:p', '0000000000005-0000-a')]);
    index.upsert(block('B1', 'older', 'page:p', '0000000000002-0000-a'));
    assert.deepEqual(index.blocks('newer').map(found => found.id), ['B1']);
    assert.deepEqual(index.blocks('older'), []);
});

test('a deleted record leaves the index, and an older version cannot bring it back', () => {
    const index = loaded([page('gym'), block('B1', 'squats', 'page:gym')]);
    index.upsert(page('gym', '0000000000002-0000-a', true));
    index.upsert(block('B1', 'squats', 'page:gym', '0000000000002-0000-a', true));
    assert.deepEqual(index.pages('gym'), []);
    assert.deepEqual(index.blocks('squats'), []);
    index.upsert(block('B1', 'squats', 'page:gym', '0000000000001-0000-a'));
    assert.deepEqual(index.blocks('squats'), []);
});

test('records of other types are not indexed', () => {
    const index = loaded([{ id: 'D1', type: 'device', hlc: '0000000000001-0000-a', deleted: false, data: { name: 'laptop' } }]);
    assert.deepEqual(index.blocks('laptop'), []);
    assert.deepEqual(index.pages('laptop'), []);
});

test('a renamed page is found by its new title only', () => {
    const index = loaded([page('reading/books', '0000000000001-0000-a')]);
    index.upsert({ ...page('reading/novels', '0000000000002-0000-a'), id: 'page:reading/books' });
    assert.deepEqual(index.pages('novels'), [{ id: 'page:reading/books', title: 'reading/novels' }]);
    assert.deepEqual(index.pages('books'), []);
});
