import { test, expect } from './fixtures.js';

const dialog = page => page.getByRole('dialog', { name: 'Search' });
const field = page => dialog(page).getByRole('combobox');
const labels = page => dialog(page).getByRole('option').locator('[data-palette-label]');
const pageTexts = (page, id) => page.evaluate(async id => {
    const { blocksOfPage } = await import('/src/store.js');
    return (await blocksOfPage(id)).filter(block => block.data.parentId === null).sort((a, b) => (a.data.order < b.data.order ? -1 : 1)).map(block => block.data.text);
}, id);

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(async () => {
        const { putRecord } = await import('/src/store.js');
        const { getClock } = await import('/src/session.js');
        const { newPage, newBlock, orderBetween } = await import('/src/records.js');
        const clock = await getClock();
        const createdAt = new Date().toISOString();
        await putRecord(newPage({ title: 'reading', kind: 'named', createdAt }, clock.tick()));
        const first = orderBetween(null, null);
        await putRecord(newBlock({ pageId: 'page:reading', parentId: null, order: first, text: 'first', createdAt }, clock.tick()));
        await putRecord(newBlock({ pageId: 'page:reading', parentId: null, order: orderBetween(first, null), text: 'second', createdAt }, clock.tick()));
    });
});

test('shared text opens the palette on pages only; picking one appends the text as its last block', async ({ page }) => {
    await page.goto('/?title=An+article&text=a+quote&url=https%3A%2F%2Fexample.org%2Fa');
    await expect(field(page)).toBeFocused();
    await expect(page.getByTestId('palette-shared')).toHaveText('a quote\nhttps://example.org/a');
    await expect(page).toHaveURL(/\/#\/pages$/);

    await page.keyboard.type('read');
    await expect(labels(page)).toHaveText(['reading', "Create page 'read'"]);
    await page.keyboard.press('Enter');
    await expect(dialog(page)).toBeHidden();
    await expect(page).toHaveURL(/#\/page\/reading$/);
    await expect.poll(() => pageTexts(page, 'page:reading')).toEqual(['first', 'second', 'a quote\nhttps://example.org/a']);

    await page.reload();
    await expect(dialog(page)).toBeHidden();
    await expect.poll(() => pageTexts(page, 'page:reading')).toHaveLength(3);
});

test('an existing page is listed before anything is typed, and Enter adds the text to it', async ({ page }) => {
    await page.goto('/?text=no+typing');
    await expect(field(page)).toBeFocused();
    await expect(labels(page).first()).toHaveText('reading');
    await expect(dialog(page).getByRole('option').filter({ hasText: 'Create page' })).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/page\/reading$/);
    await expect.poll(() => pageTexts(page, 'page:reading')).toEqual(['first', 'second', 'no typing']);
});

test.describe('with a slow store load', () => {
    test.use({ serviceWorkers: 'block' });

    test('a search typed before the index is loaded still finds the page', async ({ page }) => {
        await page.goto('/');
        await page.route('**/src/store.js', async route => {
            const response = await route.fetch();
            const body = (await response.text()).replace('export async function allRecords(', 'export async function allRecords(...args) { await new Promise(r => setTimeout(r, 1500)); return allRecordsNow(...args); }\nasync function allRecordsNow(');
            await route.fulfill({ response, body });
        });
        await page.reload();
        await page.evaluate(() => window.dispatchEvent(new CustomEvent('open-palette')));
        await expect(field(page)).toBeFocused();
        await page.keyboard.type('second');
        await expect(labels(page).first()).toHaveText('second');
    });
});

test('shared text can create a new page', async ({ page }) => {
    await page.goto('/?text=buy+milk');
    await expect(field(page)).toBeFocused();
    await page.keyboard.type('groceries');
    await expect(labels(page)).toHaveText(["Create page 'groceries'"]);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/page\/groceries$/);
    await expect.poll(() => pageTexts(page, 'page:groceries')).toEqual(['buy milk']);
});

test('Escape drops the shared text: nothing is written and the palette searches normally again', async ({ page }) => {
    await page.goto('/?text=lost');
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('open-palette')));
    await expect(field(page)).toBeFocused();
    await expect(page.getByTestId('palette-shared')).toBeHidden();
    await expect(field(page)).toHaveAttribute('placeholder', 'Search pages and blocks');
    await page.keyboard.type('first');
    await expect(labels(page).first()).toHaveText('first');
    expect(await pageTexts(page, 'page:reading')).toEqual(['first', 'second']);
});
