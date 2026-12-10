import { test, expect } from '@playwright/test';
import { today } from './helpers.js';

const screen = page => page.getByTestId('page-screen');
const pageBlocks = page => screen(page).getByTestId('page-block');
const storedPage = (page, id) => page.evaluate(async id => {
    const { getRecord } = await import('/src/store.js');
    return getRecord(id);
}, id);
const storedTexts = (page, id) => page.evaluate(async id => {
    const { blocksOfPage } = await import('/src/store.js');
    return (await blocksOfPage(id)).map(block => block.data.text);
}, id);
const goTo = (page, hash) => page.evaluate(hash => { location.hash = hash; }, hash);

test('slice 05: a link opens its page, blocks typed there persist, and the linking block is a linked reference until the link is removed', async ({ page }) => {
    const problems = [];
    page.on('console', msg => { if (msg.type() === 'error') problems.push(msg.text()); });
    page.on('pageerror', err => problems.push(err.message));
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();

    // Writing a block that links a page creates the page; the link renders as an anchor.
    await page.keyboard.type('Dune [[reading/books]]');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedPage(page, 'page:reading/books')).toMatchObject({ data: { title: 'reading/books', kind: 'named' } });
    const link = page.getByTestId('block').first().getByRole('link', { name: '[[reading/books]]' });
    await expect(link).toHaveAttribute('href', '#/page/reading/books');

    // Clicking it opens the page, with the linking block under Linked references and its source page.
    await link.click();
    await expect(page).toHaveURL(/#\/page\/reading\/books$/);
    await expect(screen(page)).toBeVisible();
    await expect(page.getByTestId('page-title')).toHaveText('reading/books');
    await expect(page.getByTestId('reference')).toHaveCount(1);
    await expect(page.getByTestId('reference').locator('.block-view')).toHaveText('Dune [[reading/books]]');
    await expect(page.getByTestId('reference-source')).toHaveText(today().shown);

    // Typing a block there persists after reload.
    await expect(pageBlocks(page)).toHaveCount(1);
    await pageBlocks(page).first().locator('.block-view').click();
    await page.keyboard.type('chapter one');
    await expect.poll(() => storedTexts(page, 'page:reading/books')).toEqual(['chapter one']);
    await page.reload();
    await expect(page.getByTestId('page-title')).toHaveText('reading/books');
    await expect(pageBlocks(page)).toHaveCount(1);
    await expect(pageBlocks(page).first().locator('.block-view')).toHaveText('chapter one');
    await expect(page.getByTestId('reference')).toHaveCount(1);

    // Removing the link removes the reference.
    await page.getByTestId('reference-source').click();
    await page.getByTestId('block').first().locator('.block-view').click({ position: { x: 4, y: 4 } });
    await page.locator('textarea').fill('Dune');
    await goTo(page, '#/page/reading/books');
    await expect(page.getByTestId('linked-empty')).toBeVisible();
    await expect(page.getByTestId('reference')).toHaveCount(0);
    await expect(pageBlocks(page).first().locator('.block-view')).toHaveText('chapter one');

    expect(problems).toEqual([]);
});

test('slice 05: a #tag is a link to the same page as [[tag]], and a title with spaces links with #[[...]]', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('try #idea');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Enter');
    await page.keyboard.type('and #[[big idea]] with [[Idea]]');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedPage(page, 'page:idea')).toMatchObject({ data: { title: 'idea' } });
    await expect.poll(() => storedPage(page, 'page:big idea')).toMatchObject({ data: { title: 'big idea' } });

    await page.getByTestId('block').first().getByRole('link', { name: '#idea' }).click();
    await expect(page.getByTestId('page-title')).toHaveText('idea');
    await expect(page.getByTestId('reference')).toHaveCount(2);
    await expect(page.getByTestId('reference-group')).toHaveCount(1);
});
