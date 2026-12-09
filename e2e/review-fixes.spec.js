import { test, expect } from '@playwright/test';
import { today } from './helpers.js';

const stored = (page, id) => page.evaluate(async id => {
    const { getRecord } = await import('/src/store.js');
    return getRecord(id);
}, id);
const storedBlocks = (page, id) => page.evaluate(async id => {
    const { blocksOfPage } = await import('/src/store.js');
    return (await blocksOfPage(id)).map(block => block.data.text);
}, id);
const goTo = (page, hash) => page.evaluate(hash => { location.hash = hash; }, hash);

// A page that was deleted an hour "in the future", the way another device with a fast clock would leave it.
const bury = (page, title) => page.evaluate(async title => {
    const { putRecord } = await import('/src/store.js');
    const { pageId } = await import('/src/records.js');
    await putRecord({ id: pageId(title), type: 'page', hlc: `${String(Date.now() + 3600000).padStart(13, '0')}-0000-other`, base: null, deleted: true, data: {} });
}, title);

async function startToday(page) {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
}

test('a link to a deleted page brings the page back', async ({ page }) => {
    await startToday(page);
    await bury(page, 'ghost');
    await page.keyboard.type('boo [[ghost]]');
    await page.keyboard.press('Enter');
    await expect.poll(() => stored(page, 'page:ghost')).toMatchObject({ deleted: false, data: { title: 'ghost', kind: 'named' } });
    const record = await stored(page, 'page:ghost');
    expect(record.hlc > `${String(Date.now() + 3500000).padStart(13, '0')}`).toBe(true);
});

test('a page that was renamed away comes back when a block links it again, in the same session', async ({ page }) => {
    await startToday(page);
    await page.keyboard.type('one [[old]]');
    await page.keyboard.press('Enter');
    await expect.poll(() => stored(page, 'page:old')).toMatchObject({ deleted: false });
    await goTo(page, '#/page/old');
    await page.getByTestId('page-rename').click();
    await page.getByTestId('rename-input').fill('new');
    await page.keyboard.press('Enter');
    await expect.poll(() => stored(page, 'page:old')).toMatchObject({ deleted: true });
    await goTo(page, '#/');
    await page.getByTestId('block').first().click();
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('two [[old]]');
    await page.keyboard.press('Enter');
    await expect.poll(() => stored(page, 'page:old')).toMatchObject({ deleted: false, data: { title: 'old' } });
});

test('typing on the Page screen of a deleted page revives it, and the block is not left on a tombstone', async ({ page }) => {
    await startToday(page);
    await bury(page, 'ghost');
    await goTo(page, '#/page/ghost');
    await expect(page.getByTestId('page-title')).toHaveText('ghost');
    await expect.poll(async () => (await stored(page, 'page:ghost')).deleted).toBe(true);
    await page.getByTestId('page-screen').getByTestId('page-block').first().locator('.block-view').click();
    await page.keyboard.type('hello');
    await expect.poll(() => storedBlocks(page, 'page:ghost')).toEqual(['hello']);
    await expect.poll(() => stored(page, 'page:ghost')).toMatchObject({ deleted: false, data: { title: 'ghost', kind: 'named' } });
});

test('Create page in the palette brings a deleted page back', async ({ page }) => {
    await startToday(page);
    await bury(page, 'ghost');
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.getByRole('dialog', { name: 'Search' }).getByRole('combobox')).toBeFocused();
    await page.keyboard.type('ghost');
    await expect(page.getByRole('dialog', { name: 'Search' }).getByRole('option').locator('[data-palette-label]')).toHaveText(["Create page 'ghost'"]);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/page\/ghost$/);
    await expect.poll(() => stored(page, 'page:ghost')).toMatchObject({ deleted: false, data: { title: 'ghost' } });
});

test('/move onto a deleted page brings the page back with the block on it', async ({ page }) => {
    await startToday(page);
    await bury(page, 'ghost');
    await page.keyboard.type('stray /move ghost');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedBlocks(page, 'page:ghost')).toEqual(['stray']);
    await expect.poll(() => stored(page, 'page:ghost')).toMatchObject({ deleted: false, data: { title: 'ghost' } });
});

test('a page can be renamed to a different case of its own title', async ({ page }) => {
    await startToday(page);
    await page.keyboard.type('Dune [[reading/books]]');
    await page.keyboard.press('Enter');
    await expect.poll(() => stored(page, 'page:reading/books')).toMatchObject({ deleted: false });
    await goTo(page, '#/page/reading/books');
    await page.getByTestId('page-screen').getByTestId('page-block').first().locator('.block-view').click();
    await page.keyboard.type('chapter');
    await expect.poll(() => storedBlocks(page, 'page:reading/books')).toEqual(['chapter']);
    await page.getByTestId('page-rename').click();
    await page.getByTestId('rename-input').fill('Reading/Books');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('page-title')).toHaveText('Reading/Books');
    await expect(page.getByTestId('rename-error')).toHaveCount(0);
    await expect.poll(() => stored(page, 'page:reading/books')).toMatchObject({ deleted: false, data: { title: 'Reading/Books' } });
    expect(await storedBlocks(page, 'page:reading/books')).toEqual(['chapter']);
    await expect.poll(() => storedBlocks(page, `page:${today().title}`)).toContain('Dune [[Reading/Books]]');
});

test('undoing a rename takes the Page screen back to the old title, and redo to the new one', async ({ page }) => {
    await startToday(page);
    await page.keyboard.type('Dune [[reading/books]]');
    await page.keyboard.press('Enter');
    await expect.poll(() => stored(page, 'page:reading/books')).toMatchObject({ deleted: false });
    await goTo(page, '#/page/reading/books');
    await page.getByTestId('page-screen').getByTestId('page-block').first().locator('.block-view').click();
    await page.keyboard.type('chapter');
    await expect.poll(() => storedBlocks(page, 'page:reading/books')).toEqual(['chapter']);
    await page.getByTestId('page-rename').click();
    await page.getByTestId('rename-input').fill('reading/novels');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('page-title')).toHaveText('reading/novels');

    await page.getByTestId('page-screen').getByTestId('page-block').first().locator('.block-view').click();
    await page.keyboard.press('Control+z');
    await expect(page).toHaveURL(/#\/page\/reading\/books$/);
    await expect(page.getByTestId('page-title')).toHaveText('reading/books');
    await expect(page.getByTestId('page-screen').getByTestId('page-block').locator('.block-view, textarea')).toHaveText(['chapter']);

    await page.getByTestId('page-screen').getByTestId('page-block').first().locator('.block-view').click();
    await page.keyboard.press('Control+Shift+z');
    await expect(page).toHaveURL(/#\/page\/reading\/novels$/);
    await expect(page.getByTestId('page-title')).toHaveText('reading/novels');
});

test('opening several pages does not pile up pagehide and visibilitychange listeners', async ({ page }) => {
    await page.addInitScript(() => {
        const live = { pagehide: new Set(), visibilitychange: new Set() };
        window.__live = live;
        for (const [target, names] of [[window, ['pagehide']], [document, ['visibilitychange']]]) {
            const add = target.addEventListener.bind(target);
            const remove = target.removeEventListener.bind(target);
            target.addEventListener = (type, listener, ...rest) => {
                if (names.includes(type)) live[type].add(listener);
                return add(type, listener, ...rest);
            };
            target.removeEventListener = (type, listener, ...rest) => {
                if (names.includes(type)) live[type].delete(listener);
                return remove(type, listener, ...rest);
            };
        }
    });
    await startToday(page);
    const counts = () => page.evaluate(() => ({ pagehide: window.__live.pagehide.size, visibilitychange: window.__live.visibilitychange.size }));
    await goTo(page, '#/page/a');
    await expect(page.getByTestId('page-title')).toHaveText('a');
    const first = await counts();
    for (const title of ['b', 'c', 'd']) {
        await goTo(page, `#/page/${title}`);
        await expect(page.getByTestId('page-title')).toHaveText(title);
    }
    expect(await counts()).toEqual(first);
});

test('markers in Linked references are links to the Tasks screen', async ({ page }) => {
    await startToday(page);
    await page.keyboard.type('. call mum @phone [[family]]');
    await page.keyboard.press('Enter');
    await expect.poll(() => stored(page, 'page:family')).toMatchObject({ deleted: false });
    await goTo(page, '#/page/family');
    const marker = page.getByTestId('reference').locator('a.marker');
    await expect(marker).toHaveText('@phone');
    await expect(marker).toHaveAttribute('href', '#/tasks/%40phone');
});

test('rendered block text is sanitised after markers are linked', async ({ page }) => {
    await startToday(page);
    const html = await page.evaluate(async () => {
        const { renderBlock } = await import('/src/markdown.js');
        return renderBlock('<img src=x onerror=alert(1) alt="a @home"> <a href="javascript:alert(1)" title="@work">x</a> @home');
    });
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('javascript:');
    expect(html.match(/<a class="marker"/g)).toHaveLength(1);
    expect(html).toContain('<a class="marker" href="#/tasks/%40home">@home</a>');
});

test('a namespace lists the segment of a deeper page even when it has no page of its own', async ({ page }) => {
    await startToday(page);
    await page.keyboard.type('Emma [[reading/books/fiction]]');
    await page.keyboard.press('Enter');
    await expect.poll(() => stored(page, 'page:reading/books/fiction')).toBeTruthy();
    await goTo(page, '#/page/reading');
    await expect(page.getByTestId('namespace-child')).toHaveText(['books']);
    await page.getByTestId('namespace-child').click();
    await expect(page).toHaveURL(/#\/page\/reading\/books$/);
    await expect(page.getByTestId('namespace-child')).toHaveText(['fiction']);
});

test('a link to a journal day opens that day', async ({ page }) => {
    await startToday(page);
    await page.keyboard.type('see [[2026-06-15]]');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('block').first().getByRole('link', { name: '[[2026-06-15]]' })).toHaveAttribute('href', '#/journal/2026-06-15');
});
