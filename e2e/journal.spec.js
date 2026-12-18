import { test, expect } from './fixtures.js';
import { today, texts, reload } from './helpers.js';

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
});

test('the heading is today as D Mon · Dow with full date on hover, and an empty block has focus', async ({ page }) => {
    const { heading, full } = today();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page.getByTestId('day-fold').first()).toHaveAttribute('title', full);
    await expect(page.locator('textarea')).toBeFocused();
    await expect(page.locator('textarea')).toHaveValue('');
});

test('Enter makes a block, clicking edits it, Backspace on an empty block deletes it, and a reload keeps the result', async ({ page }) => {
    await page.keyboard.type('one');
    await page.keyboard.press('Enter');
    await page.keyboard.type('two');
    await page.keyboard.press('Enter');
    await page.keyboard.type('three');
    expect(await texts(page)).toEqual(['one', 'two', 'three']);

    await page.getByTestId('block').filter({ hasText: 'two' }).click();
    await expect(page.locator('textarea')).toHaveValue('two');
    await page.keyboard.type(' edited');
    await page.getByTestId('block').filter({ hasText: 'three' }).click();
    await expect(page.locator('textarea')).toHaveValue('three');

    for (let i = 0; i < 5; i++) await page.keyboard.press('Backspace');
    expect(await texts(page)).toEqual(['one', 'two edited']);
    await page.keyboard.press('Backspace');
    expect(await texts(page)).toEqual(['one', 'two edited']);
    await expect(page.locator('textarea')).toHaveValue('two edited');
    await page.keyboard.type('!');
    await expect(page.locator('textarea')).toHaveValue('two edited!');

    await reload(page);
    await expect(page.getByTestId('block')).toHaveCount(3);
    expect(await texts(page)).toEqual(['one', 'two edited!']);
    await expect(page.locator('textarea')).toHaveValue('');
});

test('text typed just before a reload is kept', async ({ page }) => {
    await page.keyboard.type('quick');
    await reload(page);
    expect(await texts(page)).toEqual(['quick']);
});

test('Enter in the middle of the page inserts the new block between its neighbours', async ({ page }) => {
    await page.keyboard.type('a');
    await page.keyboard.press('Enter');
    await page.keyboard.type('c');
    await page.getByTestId('block').filter({ hasText: 'a' }).click();
    await page.keyboard.press('Enter');
    await page.keyboard.type('b');
    expect(await texts(page)).toEqual(['a', 'b', 'c']);
    await reload(page);
    expect(await texts(page)).toEqual(['a', 'b', 'c']);
});

test('clearing a saved block and moving on deletes it, except when it is the only block', async ({ page }) => {
    await page.keyboard.type('one');
    await page.keyboard.press('Enter');
    await page.keyboard.type('two');
    await page.getByTestId('block').filter({ hasText: 'one' }).click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('Backspace');
    await expect(page.locator('textarea')).toHaveValue('');
    await page.getByTestId('block').filter({ hasText: 'two' }).click();
    expect(await texts(page)).toEqual(['two']);

    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('Backspace');
    await page.getByRole('heading', { level: 1 }).click();
    await reload(page);
    const blocks = await page.evaluate(async () => (await import('/src/store.js')).allRecords('block'));
    expect(blocks.map(block => block.deleted).sort()).toEqual([false, true]);
    expect(await texts(page)).toEqual([]);
});

test('a new page is stamped after the newest record it finds', async ({ page }) => {
    const { title } = today();
    const future = `${String(Date.now() + 86400000).padStart(13, '0')}-0000-other`;
    await page.evaluate(async ([pageId, future]) => {
        const store = await import('/src/store.js');
        await new Promise(resolve => { indexedDB.open('mindfullog').onsuccess = event => { const transaction = event.target.result.transaction('records', 'readwrite'); transaction.objectStore('records').clear(); transaction.oncomplete = resolve; }; });
        await store.putRecord({ id: 'B1', type: 'block', hlc: future, base: null, deleted: false, data: { pageId, parentId: null, order: 'b', text: 'x', createdAt: 'x' } });
    }, [`page:${title}`, future]);
    await page.reload();
    // Start day adds an empty block after the one found, for typing.
    await expect(page.getByTestId('block')).toHaveCount(2);
    const created = await page.evaluate(async id => (await import('/src/store.js')).getRecord(id), `page:${title}`);
    expect(created.hlc > future).toBe(true);
});

test('a write that fails shows "Not saved" until a later write succeeds', async ({ page }) => {
    await expect(page.getByTestId('save-error')).toHaveCount(0);
    await page.evaluate(() => {
        window.__put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function (...args) {
            this.transaction.abort();
            return window.__put.apply(this, args);
        };
    });
    await page.keyboard.type('a');
    await expect(page.getByTestId('save-error')).toHaveText('Not saved');
    await page.evaluate(() => { IDBObjectStore.prototype.put = window.__put; });
    await page.keyboard.type('b');
    await expect(page.getByTestId('save-error')).toHaveCount(0);
    await reload(page);
    expect(await texts(page)).toEqual(['ab']);
});

test('the editor font is at least 16px so iOS does not zoom', async ({ page }) => {
    const size = await page.locator('textarea').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(16);
});

test('the shell shows the navigation for this width with Journal, Tasks, Pages, Calendar, Future, Habits, Settings and Help enabled', async ({ page }, testInfo) => {
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Journal' })).toHaveAttribute('aria-current', 'page');
    await expect(nav.getByRole('link')).toHaveCount(8);
    await expect(nav.getByRole('link', { name: 'Tasks' })).not.toHaveAttribute('aria-current');
    await expect(nav.getByRole('link', { name: 'Calendar' })).not.toHaveAttribute('aria-current');
    await expect(nav.getByRole('link', { name: 'Future' })).not.toHaveAttribute('aria-current');
    const labels = await nav.locator('li:visible').allInnerTexts();
    expect(labels).toEqual(['Journal', 'Tasks', 'Pages', 'Calendar', 'Future', 'Habits', 'Settings', 'Help']);

    const box = await nav.boundingBox();
    const viewport = page.viewportSize();
    if (testInfo.project.name === 'phone') {
        expect(box.y + box.height).toBeGreaterThan(viewport.height - 2);
        expect(box.width).toBeGreaterThan(viewport.width - 2);
    } else {
        expect(box.x).toBeLessThan(2);
        expect(box.width).toBeLessThan(300);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

const gutter = block => block.evaluate(el => getComputedStyle(el, '::before').content);
// The page opened on the real date, so fixed times stay on that date: another day would point `reload` at another page.
const at = (hours, minutes) => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes); };

test('a saved block shows its created time as HH:MM in the gutter, an unsaved one shows nothing, and the text stays clean', async ({ page }) => {
    await page.clock.setFixedTime(at(7, 5));
    await expect(page.getByTestId('block')).toHaveCount(1);
    expect(await gutter(page.getByTestId('block'))).toBe('""');

    await page.keyboard.type('early');
    await expect.poll(() => gutter(page.getByTestId('block').first())).toBe('"07:05"');
    await page.clock.setFixedTime(at(14, 30));
    await page.keyboard.press('Enter');
    expect(await gutter(page.getByTestId('block').nth(1))).toBe('""');
    await page.keyboard.type('later');
    await expect.poll(() => gutter(page.getByTestId('block').nth(1))).toBe('"14:30"');
    expect(await texts(page)).toEqual(['early', 'later']);

    await page.getByTestId('block').first().click();
    await page.keyboard.type(' edit');
    expect(await gutter(page.getByTestId('block').first())).toBe('"07:05"');

    await reload(page);
    expect(await gutter(page.getByTestId('block').first())).toBe('"07:05"');
    expect(await gutter(page.getByTestId('block').nth(1))).toBe('"14:30"');
    expect(await texts(page)).toEqual(['early edit', 'later']);
});

test('the gutter leaves the editor wide and the page free of horizontal scroll', async ({ page }) => {
    await page.keyboard.type('x');
    await page.keyboard.press('Enter');
    const box = await page.getByTestId('block').first().boundingBox();
    const text = await page.getByTestId('block').first().locator('.block-text').boundingBox();
    expect(text.x - box.x).toBeLessThan(80);
    expect(text.width).toBeGreaterThan(box.width - 80);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
