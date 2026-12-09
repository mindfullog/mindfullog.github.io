import { test, expect } from '@playwright/test';
import { today } from './helpers.js';

const pageBlocks = page => page.getByTestId('page-screen').getByTestId('page-block');
const stored = (page, id) => page.evaluate(async id => {
    const { getRecord } = await import('/src/store.js');
    return getRecord(id);
}, id);
const storedTexts = (page, id) => page.evaluate(async id => {
    const { blocksOfPage } = await import('/src/store.js');
    return (await blocksOfPage(id)).map(block => block.data.text);
}, id);
const goTo = (page, hash) => page.evaluate(hash => { location.hash = hash; }, hash);

test('slice 05: renaming a page moves its blocks, rewrites links everywhere, and refuses a title that is taken', async ({ page }) => {
    const problems = [];
    page.on('console', msg => { if (msg.type() === 'error') problems.push(msg.text()); });
    page.on('pageerror', err => problems.push(err.message));
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.insertText('Dune [[reading/books]] and #reading/books ok');
    await page.keyboard.press('Enter');
    await page.keyboard.insertText('see #idea ok');
    await page.keyboard.press('Enter');
    await expect.poll(() => stored(page, 'page:reading/books')).toMatchObject({ deleted: false });
    await expect.poll(() => stored(page, 'page:idea')).toMatchObject({ deleted: false });

    await goTo(page, '#/page/reading/books');
    await expect(page.getByTestId('page-title')).toHaveText('reading/books');
    await pageBlocks(page).first().locator('.block-view').click();
    await page.keyboard.type('chapter one');
    await expect.poll(() => storedTexts(page, 'page:reading/books')).toEqual(['chapter one']);

    // A title that is taken is refused and nothing changes.
    await page.getByTestId('page-rename').click();
    await page.getByTestId('rename-input').fill('idea');
    await page.getByTestId('rename-save').click();
    await expect(page.getByTestId('rename-error')).toContainText('already exists');
    await expect(page).toHaveURL(/#\/page\/reading\/books$/);
    await expect(page.getByTestId('page-title')).toHaveText('reading/books');
    await page.getByTestId('rename-cancel').click();
    await expect(page.getByTestId('rename-form')).toHaveCount(0);

    // A free title renames the page: the route follows, the blocks come along.
    await page.getByTestId('page-rename').click();
    await expect(page.getByTestId('rename-input')).toBeFocused();
    await page.getByTestId('rename-input').fill('reading/novels');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/page\/reading\/novels$/);
    await expect(page.getByTestId('page-title')).toHaveText('reading/novels');
    await expect(pageBlocks(page)).toHaveCount(1);
    await expect(pageBlocks(page).first().locator('.block-view')).toHaveText('chapter one');
    await expect(page.getByTestId('reference')).toHaveCount(1);
    await expect(page.getByTestId('reference').locator('.block-view')).toHaveText('Dune [[reading/novels]] and #reading/novels ok');

    // Today's block shows the new link, without a reload.
    await goTo(page, '#/');
    const first = page.getByTestId('block').first();
    await expect(first.getByRole('link', { name: '[[reading/novels]]' })).toHaveAttribute('href', '#/page/reading/novels');
    await expect(first.getByRole('link', { name: '#reading/novels' })).toBeVisible();
    await expect(page.getByTestId('block').nth(1)).toContainText('see #idea ok');

    // It all survives a reload; the old page is a tombstone.
    await expect.poll(() => stored(page, 'page:reading/books')).toMatchObject({ deleted: true });
    await expect.poll(() => storedTexts(page, `page:${today().title}`)).toContain('Dune [[reading/novels]] and #reading/novels ok');
    await page.reload();
    await expect(page.getByTestId('block').first().getByRole('link', { name: '[[reading/novels]]' })).toBeVisible();
    await goTo(page, '#/page/reading/novels');
    await expect(page.getByTestId('page-title')).toHaveText('reading/novels');
    await expect(pageBlocks(page).first().locator('.block-view')).toHaveText('chapter one');
    await expect(page.getByTestId('reference')).toHaveCount(1);
    expect(await stored(page, 'page:reading/novels')).toMatchObject({ deleted: false, data: { title: 'reading/novels', kind: 'named' } });

    expect(problems).toEqual([]);
});
