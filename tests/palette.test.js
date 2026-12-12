import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paletteItems, isPaletteKey, sharedText, sharePages } from '../src/palette.js';

const titles = new Map([
    ['page:2026-12-09', '2026-12-09'],
    ['page:reading/books', 'reading/books'],
]);

test('pages come first, then blocks, then "Create page" for the query', () => {
    const items = paletteItems({
        query: 'dune',
        pages: [{ id: 'page:reading/books', title: 'reading/books' }],
        blocks: [{ id: 'B1', pageId: 'page:2026-12-09', text: '- Dune notes' }],
        titles,
    });
    assert.deepEqual(items, [
        { type: 'page', label: 'reading/books', href: '#/page/reading/books' },
        { type: 'block', label: 'Dune notes', detail: '2026-12-09', blockId: 'B1', href: '#/journal/2026-12-09' },
        { type: 'create', label: "Create page 'dune'", title: 'dune', href: '#/page/dune' },
    ]);
});

test('a block on a named page links to that page', () => {
    const [item] = paletteItems({ query: 'x', pages: [], blocks: [{ id: 'B2', pageId: 'page:reading/books', text: 'Dune' }], titles });
    assert.equal(item.href, '#/page/reading/books');
    assert.equal(item.detail, 'reading/books');
});

test('no "Create page" when a page already has that title, in any case', () => {
    const items = paletteItems({ query: 'Reading/Books ', pages: [{ id: 'page:reading/books', title: 'reading/books' }], blocks: [], titles });
    assert.deepEqual(items.map(item => item.type), ['page']);
});

test('/favourite offers to add or remove the open page, only on a page', () => {
    assert.deepEqual(paletteItems({ query: '/favourite', pages: [], blocks: [], titles, starred: false }), [{ type: 'favourite', label: 'Add to favourites' }]);
    assert.deepEqual(paletteItems({ query: '/Favourite ', pages: [], blocks: [], titles, starred: true }), [{ type: 'favourite', label: 'Remove from favourites' }]);
    assert.equal(paletteItems({ query: '/favourite', pages: [], blocks: [], titles }).some(item => item.type === 'favourite'), false);
});

test('a blank query offers nothing', () => {
    assert.deepEqual(paletteItems({ query: '  ', pages: [], blocks: [], titles }), []);
});

test('a block whose page is unknown is left out', () => {
    const items = paletteItems({ query: 'q', pages: [], blocks: [{ id: 'B3', pageId: 'page:gone', text: 'q' }], titles });
    assert.deepEqual(items.map(item => item.type), ['create']);
});

test('a title with special characters is escaped in the create link', () => {
    const [item] = paletteItems({ query: 'a b/c?', pages: [], blocks: [], titles });
    assert.equal(item.href, '#/page/a%20b/c%3F');
});

test('the created title has its whitespace collapsed', () => {
    const [item] = paletteItems({ query: '  big\t  idea ', pages: [], blocks: [], titles });
    assert.equal(item.title, 'big idea');
    assert.equal(item.label, "Create page 'big idea'");
    assert.equal(item.href, '#/page/big%20idea');
});

test('no "Create page" for a title with [ or ], which a link cannot hold', () => {
    assert.deepEqual(paletteItems({ query: 'a [[b]]', pages: [], blocks: [], titles }), []);
    assert.deepEqual(paletteItems({ query: 'a]', pages: [], blocks: [], titles }), []);
});

test('"Create page" matches an existing title whatever its spacing', () => {
    const items = paletteItems({ query: 'big   idea', pages: [{ id: 'page:big idea', title: 'big idea' }], blocks: [], titles });
    assert.deepEqual(items.map(item => item.type), ['page']);
});

test('Cmd-K opens the palette on macOS and Ctrl-K elsewhere', () => {
    assert.equal(isPaletteKey({ key: 'k', metaKey: true, ctrlKey: false }, 'MacIntel'), true);
    assert.equal(isPaletteKey({ key: 'k', metaKey: false, ctrlKey: true }, 'MacIntel'), false);
    assert.equal(isPaletteKey({ key: 'k', metaKey: false, ctrlKey: true }, 'Win32'), true);
    assert.equal(isPaletteKey({ key: 'k', metaKey: true, ctrlKey: false }, 'Win32'), false);
    assert.equal(isPaletteKey({ key: 'K', metaKey: true, ctrlKey: false }, 'MacIntel'), true);
    assert.equal(isPaletteKey({ key: 'j', metaKey: true, ctrlKey: false }, 'MacIntel'), false);
});

test('"/goal text" offers only adding the goal to the current month page', () => {
    const items = paletteItems({ query: '/goal  read 2 books', pages: [{ title: 'reading' }], blocks: [], titles: new Map(), today: new Date(2026, 11, 9) });
    assert.deepEqual(items, [{ type: 'goal', label: "Add goal 'read 2 books' to 2026-12", text: '. read 2 books', title: '2026-12', href: '#/page/2026-12' }]);
    assert.equal(paletteItems({ query: '/goal', pages: [], blocks: [], titles: new Map() }).some(item => item.type === 'goal'), false);
});

test('"devices" offers the Devices screen first, before page results', () => {
    const [item, ...rest] = paletteItems({ query: 'Device', pages: [{ id: 'page:devices-ideas', title: 'devices-ideas' }], blocks: [], titles });
    assert.deepEqual(item, { type: 'screen', label: 'Devices', href: '#/devices' });
    assert.equal(rest[0].type, 'page');
});

test('a query that is not part of "devices" does not offer the Devices screen', () => {
    assert.ok(!paletteItems({ query: 'dune', pages: [], blocks: [], titles }).some(item => item.type === 'screen'));
});

test('/audit offers the link audit overlay', () => {
    assert.deepEqual(paletteItems({ query: '/audit', pages: [], blocks: [], titles }), [{ type: 'audit', label: 'Link audit' }]);
});

test('/review week and /review month offer the review overlay', () => {
    assert.deepEqual(paletteItems({ query: '/review week', pages: [], blocks: [], titles }), [{ type: 'review', label: 'Review week', kind: 'week' }]);
    assert.deepEqual(paletteItems({ query: '/Review  month', pages: [], blocks: [], titles }), [{ type: 'review', label: 'Review month', kind: 'month' }]);
});

test('shared text is the text, then the URL unless the text has it', () => {
    const shared = query => sharedText(new URLSearchParams(query));
    assert.equal(shared('text=a+quote&url=https://x.org/a'), 'a quote\nhttps://x.org/a');
    assert.equal(shared('title=T&text=read+https://x.org/a&url=https://x.org/a'), 'read https://x.org/a');
    assert.equal(shared('text=line+one%0Aline+two'), 'line one\nline two');
    assert.equal(shared('title=Only+a+title'), 'Only a title');
    assert.equal(shared(''), '');
    assert.equal(shared('text=++'), '');
});

test('a shared bare URL with a title becomes a link, with brackets in the title escaped', () => {
    const shared = query => sharedText(new URLSearchParams(query));
    assert.equal(shared('title=An+article&text=https://x.org/a'), '[An article](https://x.org/a)');
    assert.equal(shared('title=%5B%5Bx%5D%5D&url=https://x.org/a'), '[\\[\\[x\\]\\]](https://x.org/a)');
});

test('while sharing, only pages and "Create page" are offered: no blocks and no commands', () => {
    const items = paletteItems({
        query: 'dune',
        pages: [{ id: 'page:reading/books', title: 'reading/books' }],
        blocks: [{ id: 'B1', pageId: 'page:2026-12-09', text: 'Dune notes' }],
        titles,
        sharing: true,
    });
    assert.deepEqual(items, [
        { type: 'page', label: 'reading/books', href: '#/page/reading/books' },
        { type: 'create', label: "Create page 'dune'", title: 'dune', href: '#/page/dune' },
    ]);
    assert.deepEqual(paletteItems({ query: '/audit', pages: [], blocks: [], titles, sharing: true }).map(item => item.type), ['create']);
    assert.deepEqual(paletteItems({ query: 'devices', pages: [], blocks: [], titles, sharing: true }).map(item => item.type), ['create']);
});

test('while sharing, an empty query lists the recent pages; without sharing it lists nothing', () => {
    const recent = [{ title: 'reading' }, { title: '2026-12-09' }];
    assert.deepEqual(paletteItems({ query: ' ', pages: [], blocks: [], titles, sharing: true, recent }), [
        { type: 'page', label: 'reading', href: '#/page/reading' },
        { type: 'page', label: '2026-12-09', href: '#/journal/2026-12-09' },
    ]);
    assert.deepEqual(paletteItems({ query: '', pages: [], blocks: [], titles, recent }), []);
});

test('pages offered for sharing put favourites first, then the most recently changed', () => {
    const page = (title, hlc) => ({ id: `page:${title}`, type: 'page', hlc, deleted: false, data: { title } });
    const records = [
        page('old', '0001'),
        page('new', '0003'),
        page('starred', '0002'),
        { id: 'fav:page:starred', type: 'favourite', hlc: '0002', deleted: false, data: { pageId: 'page:starred' } },
    ];
    assert.deepEqual(sharePages(records).map(item => item.title), ['starred', 'new', 'old']);
});
