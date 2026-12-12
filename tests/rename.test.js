import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rewriteLinks, planRename } from '../src/rename.js';
import { createHistory, change } from '../src/undo.js';

test('rewriteLinks rewrites [[old]], #old and #[[old]] to the new title', () => {
    assert.equal(rewriteLinks('Dune [[reading/books]]', 'reading/books', 'reading/novels'), 'Dune [[reading/novels]]');
    assert.equal(rewriteLinks('Dune #reading/books', 'reading/books', 'reading/novels'), 'Dune #reading/novels');
    assert.equal(rewriteLinks('Dune #[[reading/books]]', 'reading/books', 'reading/novels'), 'Dune #[[reading/novels]]');
});

test('rewriteLinks matches the normalised title and rewrites every occurrence', () => {
    assert.equal(rewriteLinks('[[Reading/Books]] and [[ reading/books ]] and #READING/books', 'reading/books', 'novels'), '[[novels]] and [[novels]] and #novels');
    assert.equal(rewriteLinks('[[my  books]]', 'My Books', 'novels'), '[[novels]]');
});

test('rewriteLinks leaves other links, code spans and plain text alone', () => {
    const text = '[[reading]] [[reading/books/old]] #reading `[[reading/books]]` reading/books';
    assert.equal(rewriteLinks(text, 'reading/books', 'reading/novels'), text);
});

test('rewriteLinks writes a tag whose new title cannot be a bare tag as #[[...]]', () => {
    assert.equal(rewriteLinks('#books', 'books', 'my novels'), '#[[my novels]]');
    assert.equal(rewriteLinks('[[books]]', 'books', 'my novels'), '[[my novels]]');
});

const page = (title, extra = {}, hlc = 'h1') => ({ id: `page:${title}`, type: 'page', hlc, base: null, deleted: false, data: { title, kind: 'named', createdAt: 'c', ...extra } });
const block = (id, pageId, text, extra = {}) => ({ id, type: 'block', hlc: 'h1', base: null, deleted: false, data: { pageId, parentId: null, order: 'b', text, createdAt: 'c', ...extra } });
const tombstone = record => ({ ...record, deleted: true, data: {} });

function plan(pages, blocks, to, from = 'reading/books') {
    let n = 0;
    return planRename({ pages, blocks, from, to, tick: () => `z${String(++n).padStart(4, '0')}` });
}
const after = (result, id) => result.changes.map(([, record]) => record).find(record => record.id === id);

test('planRename creates the new page, moves the blocks, rewrites links elsewhere and tombstones the old page', () => {
    const result = plan(
        [page('reading/books', { createdAt: 'old' }), page('2026-06-01', { kind: 'journal' })],
        [block('A', 'page:reading/books', 'chapter [[reading/books]]'), block('B', 'page:2026-06-01', 'Dune #reading/books'), block('C', 'page:2026-06-01', 'unrelated')],
        'Reading/Novels',
    );
    assert.equal(result.error, undefined);
    assert.deepEqual(after(result, 'page:reading/novels').data, { title: 'Reading/Novels', kind: 'named', createdAt: 'old' });
    assert.equal(after(result, 'page:reading/books').deleted, true);
    assert.deepEqual(after(result, 'A').data, { pageId: 'page:reading/novels', parentId: null, order: 'b', text: 'chapter [[Reading/Novels]]', createdAt: 'c' });
    assert.equal(after(result, 'B').data.text, 'Dune #Reading/Novels');
    assert.equal(after(result, 'B').data.pageId, 'page:2026-06-01');
    assert.equal(after(result, 'C'), undefined);
    assert.equal(result.changes.length, 4);
});

test('planRename ignores deleted blocks', () => {
    const result = plan([page('reading/books')], [tombstone(block('A', 'page:reading/books', 'x'))], 'novels');
    assert.deepEqual(result.changes.map(([, record]) => record.id).sort(), ['page:novels', 'page:reading/books']);
});

test('planRename refuses a title that is taken, even by a page with no blocks', () => {
    const pages = [page('reading/books'), page('novels')];
    assert.match(plan(pages, [], 'Novels').error, /already exists/);
    assert.match(plan(pages, [], 'reading/books').error, /already exists/);
});

test('planRename may reuse the title of a deleted page', () => {
    const result = plan([page('reading/books'), tombstone(page('novels', {}, 'h0'))], [], 'novels');
    assert.equal(result.error, undefined);
    assert.equal(after(result, 'page:novels').deleted, false);
    assert.equal(after(result, 'page:novels').base, 'h0');
});

test('planRename refuses titles that are empty, cannot be linked, or are not named pages', () => {
    const pages = [page('reading/books')];
    assert.match(plan(pages, [], '   ').error, /empty/i);
    assert.match(plan(pages, [], 'a [[b]]').error, /\[/);
    assert.match(plan(pages, [], '2026-06-01').error, /named/i);
    assert.match(plan(pages, [], 'future/2027').error, /named/i);
});

test('planRename refuses a page that is missing or not named', () => {
    assert.match(plan([], [], 'novels').error, /named/i);
    assert.match(plan([page('2026-06-01', { kind: 'journal' })], [], 'novels', '2026-06-01').error, /named/i);
});

test('a rename is one undo step that restores every record, and redo applies it again', () => {
    const pages = [page('reading/books')];
    const blocks = [block('A', 'page:reading/books', 'x'), block('B', 'page:2026-06-01', '[[reading/books]]')];
    const result = plan(pages, blocks, 'novels');
    const current = new Map([...pages, ...blocks].map(record => [record.id, record]));
    result.changes.forEach(([, record]) => current.set(record.id, record));
    const history = createHistory();
    history.push(result.changes.map(([before, record]) => change(before, record)));
    let n = 100;
    const tick = () => `z${++n}`;
    const apply = written => written.forEach(record => current.set(record.id, record));

    apply(history.undo(id => current.get(id), tick));
    assert.equal(current.get('page:novels').deleted, true);
    assert.equal(current.get('page:reading/books').deleted, false);
    assert.equal(current.get('page:reading/books').data.title, 'reading/books');
    assert.equal(current.get('A').data.pageId, 'page:reading/books');
    assert.equal(current.get('B').data.text, '[[reading/books]]');

    apply(history.redo(id => current.get(id), tick));
    assert.equal(current.get('page:novels').deleted, false);
    assert.equal(current.get('page:reading/books').deleted, true);
    assert.equal(current.get('A').data.pageId, 'page:novels');
    assert.equal(current.get('B').data.text, '[[novels]]');
});

test('planRename may change only the case of a title: the page keeps its id, and links are rewritten in place', () => {
    const result = plan(
        [page('reading/books')],
        [block('A', 'page:reading/books', 'chapter [[reading/books]]'), block('B', 'page:2026-06-01', 'Dune #reading/books')],
        'Reading/Books',
    );
    assert.equal(result.error, undefined);
    assert.deepEqual(result.changes.map(([, record]) => record.id).sort(), ['A', 'B', 'page:reading/books']);
    const renamed = after(result, 'page:reading/books');
    assert.equal(renamed.deleted, false);
    assert.equal(renamed.data.title, 'Reading/Books');
    assert.equal(renamed.base, 'h1');
    assert.equal(after(result, 'A').data.pageId, 'page:reading/books');
    assert.equal(after(result, 'A').data.text, 'chapter [[Reading/Books]]');
    assert.equal(after(result, 'B').data.text, 'Dune #Reading/Books');
});

const star = (title, deleted = false, at = 'A1') => ({ id: `favourite:page:${title}`, type: 'favourite', hlc: 'h2', base: null, deleted, data: deleted ? {} : { pageId: `page:${title}`, at } });

function planStarred(favourites, to = 'novels') {
    let n = 0;
    return planRename({ pages: [page('reading/books')], blocks: [], favourites, from: 'reading/books', to, tick: () => `z${String(++n).padStart(4, '0')}` });
}

test('planRename moves a live favourite to the new page in the same changes, keeping its time', () => {
    const result = planStarred([star('reading/books')]);
    assert.equal(after(result, 'favourite:page:reading/books').deleted, true);
    assert.deepEqual(after(result, 'favourite:page:novels').data, { pageId: 'page:novels', at: 'A1' });
    assert.equal(after(result, 'favourite:page:novels').deleted, false);
    assert.equal(result.changes.length, 4);
});

test('planRename revives a tombstoned favourite at the new title', () => {
    const result = planStarred([star('reading/books'), { ...star('novels', true), hlc: 'h0' }]);
    assert.equal(after(result, 'favourite:page:novels').deleted, false);
    assert.equal(after(result, 'favourite:page:novels').base, 'h0');
});

test('planRename writes no favourite records for an unstarred page, a tombstoned star, or a case-only rename', () => {
    assert.equal(planStarred([]).changes.length, 2);
    assert.equal(planStarred([star('reading/books', true)]).changes.length, 2);
    assert.equal(planStarred([star('reading/books')], 'Reading/Books').changes.length, 1);
});
