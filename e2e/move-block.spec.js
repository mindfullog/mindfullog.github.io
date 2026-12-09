import { test, expect } from '@playwright/test';
import { texts, depths, reload, undo } from './helpers.js';

const popup = page => page.getByTestId('completion');
const options = page => popup(page).getByRole('option').locator('span:not(.completion-glyph)');
const storedTexts = (page, title) => page.evaluate(async title => {
    const { blocksOfPage } = await import('/src/store.js');
    const { pageId } = await import('/src/records.js');
    return (await blocksOfPage(pageId(title))).sort((a, b) => (a.data.order < b.data.order ? -1 : 1)).map(block => [block.data.text, block.data.parentId === null]);
}, title);

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('Dune [[reading/novels]]');
    await page.keyboard.press('Enter');
    await page.keyboard.type('top');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.type('mid');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.type('leaf');
    await page.getByTestId('block').nth(2).click();
    await expect(page.locator('textarea')).toHaveValue('mid');
});

test('/move offers pages, and choosing one moves the block with its children to that page', async ({ page }) => {
    await page.keyboard.press('End');
    await page.keyboard.type(' /mov');
    await page.keyboard.press('Enter');
    await expect(page.locator('textarea')).toHaveValue('mid /move ');
    await page.keyboard.type('read');
    await expect(options(page)).toHaveText(['reading/novels', "Create page 'read'"]);
    await page.keyboard.press('Enter');
    await expect(popup(page)).toHaveCount(0);

    await expect.poll(() => texts(page)).toEqual(['Dune [[reading/novels]]', 'top']);
    await expect.poll(() => storedTexts(page, 'reading/novels')).toEqual([['mid', true], ['leaf', false]]);
    await reload(page);
    expect(await texts(page)).toEqual(['Dune [[reading/novels]]', 'top']);

    await page.evaluate(() => { location.hash = '#/page/reading/novels'; });
    await expect(page.getByTestId('page-title')).toHaveText('reading/novels');
    const blocks = page.getByTestId('page-screen').getByTestId('page-block');
    await expect(blocks.locator('textarea, .block-view')).toHaveText(['mid', 'leaf']);
    expect(await blocks.evaluateAll(list => list.map(block => Number(block.dataset.depth)))).toEqual([0, 1]);
});

test('/move creates the target page when it does not exist', async ({ page }) => {
    await page.keyboard.press('End');
    await page.keyboard.type(' /move fresh/page');
    await expect(options(page)).toHaveText(["Create page 'fresh/page'"]);
    await page.keyboard.press('Enter');
    await expect.poll(() => storedTexts(page, 'fresh/page')).toEqual([['mid', true], ['leaf', false]]);
    await expect.poll(() => page.evaluate(async () => (await (await import('/src/store.js')).getRecord('page:fresh/page'))?.data.title)).toBe('fresh/page');
});

test('a move is one undo step, and redo moves it again', async ({ page }) => {
    await page.keyboard.press('End');
    await page.keyboard.type(' /move reading/novels');
    await page.keyboard.press('Enter');
    await expect.poll(() => texts(page)).toEqual(['Dune [[reading/novels]]', 'top']);
    await undo(page);
    await expect.poll(() => texts(page)).toEqual(['Dune [[reading/novels]]', 'top', 'mid /move reading/novels', 'leaf']);
    expect(await depths(page)).toEqual([0, 0, 1, 2]);
    await expect.poll(() => storedTexts(page, 'reading/novels')).toEqual([]);
    await page.keyboard.press('Control+Shift+z');
    await expect.poll(() => texts(page)).toEqual(['Dune [[reading/novels]]', 'top']);
    await expect.poll(() => storedTexts(page, 'reading/novels')).toEqual([['mid', true], ['leaf', false]]);
});
