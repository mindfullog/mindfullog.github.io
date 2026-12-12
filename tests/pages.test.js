import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recentPages, favouritePages } from '../src/pages.js';

const page = (id, title, hlc, deleted = false) => ({ id, type: 'page', hlc, deleted, data: { title } });
const block = (id, pageId, text, hlc, deleted = false) => ({ id, type: 'block', hlc, deleted, data: { pageId, text } });

test('recentPages orders live pages by their most recently changed block', () => {
    const records = [
        page('page:older', 'Older', '0000000001000-0000-test'),
        block('a', 'page:older', 'note', '0000000003000-0000-test'),
        page('page:newer', 'Newer', '0000000002000-0000-test'),
        page('page:deleted', 'Deleted', '0000000004000-0000-test', true),
    ];
    assert.deepEqual(recentPages(records).map(result => result.title), ['Older', 'Newer']);
});

test('recentPages includes page content, tags, and properties in its search text', () => {
    const [result] = recentPages([
        page('page:reading', 'Reading list', '0000000001000-0000-test'),
        block('a', 'page:reading', 'genre:: fiction\n#books\nThe Left Hand of Darkness', '0000000001000-0001-test'),
    ]);
    assert.match(result.searchText, /reading list/);
    assert.match(result.searchText, /genre:: fiction/);
    assert.match(result.searchText, /#books/);
    assert.match(result.searchText, /left hand/);
});

const favourite = (pageId, deleted = false) => ({ id: `favourite:${pageId}`, type: 'favourite', hlc: '0000000005000-0000-test', deleted, data: deleted ? {} : { pageId, at: 'a' } });

test('recentPages flags live favourites of live pages and ignores orphan and tombstoned ones', () => {
    const records = [
        page('page:a', 'A', '0000000001000-0000-test'),
        page('page:b', 'B', '0000000002000-0000-test'),
        page('page:c', 'C', '0000000003000-0000-test', true),
        favourite('page:a'),
        favourite('page:b', true),
        favourite('page:c'),
        favourite('page:missing'),
    ];
    assert.deepEqual(recentPages(records).map(result => [result.title, result.favourite]), [['B', false], ['A', true]]);
});

test('favouritePages sorts by raw title, numeric and case-insensitive, so dates are chronological', () => {
    const pages = ['reading/books', '2026-12-01', 'Ideas 10', '2026-02-15', 'ideas 9'].map(title => ({ title, favourite: true }));
    pages.push({ title: 'other', favourite: false });
    assert.deepEqual(favouritePages(pages).map(result => result.title), ['2026-02-15', '2026-12-01', 'ideas 9', 'Ideas 10', 'reading/books']);
});
