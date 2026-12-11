import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recentPages } from '../src/pages.js';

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
