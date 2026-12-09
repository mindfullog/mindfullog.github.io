import { test, expect } from '@playwright/test';
import { today, storedTexts } from './helpers.js';

const popup = page => page.getByTestId('completion');
const options = page => popup(page).getByRole('option').locator('span:not(.completion-glyph)');
const palette = page => page.getByRole('dialog', { name: 'Search' });
const paletteLabels = page => palette(page).getByRole('option').locator('[data-palette-label]');
const navLink = (page, name) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name });
const pageBlocks = page => page.getByTestId('page-screen').getByTestId('page-block');
const goTo = (page, hash) => page.evaluate(hash => { location.hash = hash; }, hash);
const storedPage = (page, id) => page.evaluate(async id => {
    const { getRecord } = await import('/src/store.js');
    return getRecord(id);
}, id);

test('slice 05 demo: link a new page, namespaces, tags, rename, Cmd-K, task filter, /move', async ({ page }) => {
    const problems = [];
    page.on('console', msg => { if (msg.type() === 'error') problems.push(msg.text()); });
    page.on('pageerror', err => problems.push(err.stack));
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    const field = page.locator('textarea');

    // 1. Type with real keystrokes; the popup offers "Create page" and choosing it completes the link.
    await page.keyboard.type('Dune [[reading/books');
    await expect(field).toHaveValue('Dune [[reading/books]]');
    await expect(options(page)).toHaveText(["Create page 'reading/books'"]);
    await page.keyboard.press('Enter');
    await expect(popup(page)).toHaveCount(0);
    await expect(field).toHaveValue('Dune [[reading/books]]');
    await expect.poll(() => storedPage(page, 'page:reading/books')).toMatchObject({ data: { title: 'reading/books', kind: 'named' } });

    // Today also needs a #tag, two tasks and a block to move later, typed the same way.
    await page.keyboard.press('Enter');
    await page.keyboard.type('see #idea');
    await expect(options(page)).toHaveText(["Create page 'idea'"]);
    await page.keyboard.press('Enter');
    await expect(field).toHaveValue('see #idea');
    await expect.poll(() => storedPage(page, 'page:idea')).toMatchObject({ data: { title: 'idea' } });
    await page.keyboard.press('Escape');
    await page.keyboard.press('Enter');
    await page.keyboard.type('. water plants @home');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.type('. buy milk @shop');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.type('move me');
    await expect.poll(() => storedTexts(page, today().title)).toEqual(['. buy milk @shop', '. water plants @home', 'Dune [[reading/books]]', 'move me', 'see #idea']);
    await page.keyboard.press('Escape');

    // 2. reading/books lists Dune under Linked references; reading lists books.
    await page.getByTestId('block').first().getByRole('link', { name: '[[reading/books]]' }).click();
    await expect(page).toHaveURL(/#\/page\/reading\/books$/);
    await expect(page.getByTestId('page-title')).toHaveText('reading/books');
    await expect(page.getByTestId('reference')).toHaveCount(1);
    await expect(page.getByTestId('reference').locator('.block-view')).toHaveText('Dune [[reading/books]]');
    await goTo(page, '#/page/reading');
    await expect(page.getByTestId('page-title')).toHaveText('reading');
    await expect(page.getByTestId('namespace-child')).toHaveText(['books']);

    // 3. The #idea tag opens the idea page, where the block is a linked reference.
    await goTo(page, '#/');
    await page.getByTestId('block').filter({ hasText: 'see #idea' }).getByRole('link', { name: '#idea' }).click();
    await expect(page.getByTestId('page-title')).toHaveText('idea');
    await expect(page.getByTestId('reference').locator('.block-view')).toHaveText('see #idea');

    // 4. Rename reading/books to reading/novels; today's block follows.
    await goTo(page, '#/page/reading/books');
    await page.getByTestId('page-rename').click();
    await page.getByTestId('rename-input').fill('reading/novels');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/page\/reading\/novels$/);
    await expect(page.getByTestId('page-title')).toHaveText('reading/novels');
    await goTo(page, '#/');
    await expect(page.getByTestId('block').first().getByRole('link', { name: '[[reading/novels]]' })).toHaveAttribute('href', '#/page/reading/novels');
    await expect.poll(() => storedTexts(page, today().title)).toContain('Dune [[reading/novels]]');

    // 5. Cmd-K finds the block by its text, then creates a page from a new name.
    await page.keyboard.press('ControlOrMeta+k');
    await expect(palette(page).getByRole('combobox')).toBeFocused();
    await page.keyboard.type('dune');
    await expect(paletteLabels(page)).toHaveText(['Dune [[reading/novels]]', "Create page 'dune'"]);
    await page.keyboard.press('Escape');
    await expect(palette(page)).toBeHidden();
    await page.keyboard.press('ControlOrMeta+k');
    await expect(palette(page).getByRole('combobox')).toBeFocused();
    await page.keyboard.type('gardening');
    await expect(paletteLabels(page)).toHaveText(["Create page 'gardening'"]);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/page\/gardening$/);
    await expect(page.getByTestId('page-title')).toHaveText('gardening');
    await expect.poll(() => storedPage(page, 'page:gardening')).toMatchObject({ data: { title: 'gardening', kind: 'named' } });

    // 6. The Tasks screen filters by @home.
    await navLink(page, 'Tasks').click();
    await expect(page.getByTestId('task')).toHaveCount(2);
    await page.getByTestId('task-filter-item').filter({ hasText: '@home' }).click();
    await expect(page.getByTestId('task')).toHaveCount(1);
    await expect(page.getByTestId('task').locator('.block-view')).toHaveText('water plants @home');

    // 7. /move reading/novels sends the block there.
    await navLink(page, 'Journal').click();
    await expect(field).toHaveValue('move me');
    await field.click();
    await page.keyboard.press('End');
    await page.keyboard.type(' /move reading/novels');
    await expect(popup(page)).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(popup(page)).toHaveCount(0);
    await expect.poll(() => storedTexts(page, today().title)).toEqual(['. buy milk @shop', '. water plants @home', 'Dune [[reading/novels]]', 'see #idea']);
    await goTo(page, '#/page/reading/novels');
    await expect(page.getByTestId('page-title')).toHaveText('reading/novels');
    await expect(pageBlocks(page).locator('textarea, .block-view')).toHaveText(['move me']);
    await page.reload();
    await expect(page.getByTestId('page-title')).toHaveText('reading/novels');
    await expect(pageBlocks(page).locator('textarea, .block-view')).toHaveText(['move me']);

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
    expect(problems).toEqual([]);
});
