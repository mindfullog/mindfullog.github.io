import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linkAudit } from '../src/audit.js';

const HLC = '0000000001000-0000-test';
const page = (title, kind = 'named', deleted = false) => ({ id: `page:${title.toLowerCase()}`, type: 'page', hlc: HLC, base: null, deleted, data: { title, kind, createdAt: 'x' } });
const block = (id, title, text, deleted = false) => ({ id, type: 'block', hlc: HLC, base: null, deleted, data: { pageId: `page:${title.toLowerCase()}`, parentId: null, order: 'n', text, createdAt: 'x' } });

test('an orphan is a named page with no links in or out', () => {
    const records = [
        page('lonely'), block('a', 'lonely', 'nothing here'),
        page('src'), block('b', 'src', 'see [[dst]]'), page('dst'), block('c', 'dst', 'hello'),
        page('2026-12-09', 'journal'), block('d', '2026-12-09', 'plain'),
        page('2026-12', 'month'), block('e', '2026-12', 'plain'),
        page('selfish'), block('f', 'selfish', 'me [[selfish]]'),
    ];
    assert.deepEqual(linkAudit(records).orphans.map(({ title }) => title), ['lonely', 'selfish']);
});

test('a page linked only from a journal day is not an orphan, and #tags are links', () => {
    const records = [
        page('2026-12-09', 'journal'), block('a', '2026-12-09', 'read #books'), page('books'), block('b', 'books', 'x'),
        page('deleted-src'), block('c', 'deleted-src', 'to [[other]]', true), page('other'), block('d', 'other', 'x'),
    ];
    assert.deepEqual(linkAudit(records).orphans.map(({ title }) => title), ['deleted-src', 'other']);
});

test('empty links list the page with no blocks and the pages that link it', () => {
    const records = [
        page('a'), block('x', 'a', 'to [[Ghost]] and #ghost'), page('b'), block('y', 'b', 'to [[ghost]]'),
        page('ghost'), block('z', 'ghost', 'deleted', true),
        page('full'), block('w', 'full', 'x'), block('v', 'a', '[[full]]'),
        page('unrecorded-from'), block('u', 'unrecorded-from', '[[nowhere]]'),
    ];
    assert.deepEqual(linkAudit(records).emptyLinks, [
        { title: 'ghost', from: ['a', 'b'] },
        { title: 'nowhere', from: ['unrecorded-from'] },
    ]);
});

test('suggestions pair named pages that share 2+ tags and do not link each other', () => {
    const records = [
        page('p'), block('a', 'p', '#x #y'),
        page('q'), block('b', 'q', '#x'), block('c', 'q', '#y #z'),
        page('r'), block('d', 'r', '#x'),
        page('s'), block('e', 's', '#x #y and [[p]] [[q]]'),
    ];
    assert.deepEqual(linkAudit(records).suggestions, [{ a: 'p', b: 'q', tags: ['#x', '#y'] }]);
});

test('a tag alone does not list an empty page, and blocks on a deleted page do not fill it', () => {
    const records = [
        page('a'), block('x', 'a', 'about #someday and [[gone]]'),
        page('gone', 'named', true), block('y', 'gone', 'left behind'),
    ];
    assert.deepEqual(linkAudit(records).emptyLinks, [{ title: 'gone', from: ['a'] }]);
});
