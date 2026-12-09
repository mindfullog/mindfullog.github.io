import { test, expect } from '@playwright/test';
import { undo } from './helpers.js';

const popup = page => page.getByTestId('completion');
const options = page => popup(page).getByRole('option').locator('span:not(.completion-glyph)');
const field = page => page.locator('textarea');
const storedPage = (page, id) => page.evaluate(async id => {
    const { getRecord } = await import('/src/store.js');
    return getRecord(id);
}, id);

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(field(page)).toBeFocused();
    await page.keyboard.type('Dune [[reading/books]]');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedPage(page, 'page:reading/books')).toMatchObject({ data: { title: 'reading/books' } });
});

test('typing [[ closes the link with ]] and the caret inside; typing ]] over it does not double it', async ({ page }) => {
    await page.keyboard.type('[[');
    await expect(field(page)).toHaveValue('[[]]');
    await page.keyboard.type('plain]]');
    await expect(field(page)).toHaveValue('[[plain]]');
    await page.keyboard.type(' end');
    await expect(field(page)).toHaveValue('[[plain]] end');
});

test('"Dune [[read" offers the existing page, and choosing it completes the link with the caret after it', async ({ page }) => {
    await page.keyboard.type('Dune [[read');
    await expect(field(page)).toHaveValue('Dune [[read]]');
    await expect(options(page)).toHaveText(['reading/books', "Create page 'read'"]);
    await page.keyboard.press('Enter');
    await expect(popup(page)).toHaveCount(0);
    await expect(field(page)).toHaveValue('Dune [[reading/books]]');
    await page.keyboard.type(' again');
    await expect(field(page)).toHaveValue('Dune [[reading/books]] again');
    await expect(page.getByTestId('block')).toHaveCount(2);
});

test('choosing a page is one undo step that returns to what was typed', async ({ page }) => {
    await page.keyboard.type('Dune [[read');
    await page.keyboard.press('Enter');
    await expect(field(page)).toHaveValue('Dune [[reading/books]]');
    await undo(page);
    await expect(field(page)).toHaveValue('Dune [[read]]');
});

test('"Create page" makes the page and the link', async ({ page }) => {
    await page.keyboard.type('Dune [[reading/novels');
    await expect(options(page)).toHaveText(["Create page 'reading/novels'"]);
    await expect.poll(() => storedPage(page, 'page:reading/novels')).toBeUndefined();
    await page.keyboard.press('Enter');
    await expect(field(page)).toHaveValue('Dune [[reading/novels]]');
    await expect.poll(() => storedPage(page, 'page:reading/novels')).toMatchObject({ data: { title: 'reading/novels', kind: 'named' } });
});

test('a half-typed link does not create a page', async ({ page }) => {
    await page.keyboard.type('Dune [[reading/no');
    await expect.poll(() => page.evaluate(async () => {
        const { allRecords } = await import('/src/store.js');
        return (await allRecords('block')).map(block => block.data.text);
    })).toContain('Dune [[reading/no]]');
    expect(await storedPage(page, 'page:reading/no')).toBeUndefined();
});

test('a near miss in the query still finds the page', async ({ page }) => {
    await page.keyboard.type('[[readng');
    await expect(options(page).first()).toHaveText('reading/books');
});

test('# completes to #title for a single word, and #[[title]] when the title has spaces', async ({ page }) => {
    await page.keyboard.type('see [[weekly review]]');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedPage(page, 'page:weekly review')).not.toBeUndefined();
    await page.keyboard.type('plan #wee');
    await expect(options(page)).toHaveText(['weekly review', "Create page 'wee'"]);
    await page.keyboard.press('Tab');
    await expect(field(page)).toHaveValue('plan #[[weekly review]]');
    await page.keyboard.press('Enter');
    await page.keyboard.type('#idea');
    await expect(options(page)).toHaveText(["Create page 'idea'"]);
    await page.keyboard.press('Enter');
    await expect(field(page)).toHaveValue('#idea');
    await expect.poll(() => storedPage(page, 'page:idea')).toMatchObject({ data: { title: 'idea' } });
});

test('Escape closes page search and keeps the text', async ({ page }) => {
    await page.keyboard.type('[[read');
    await expect(popup(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(popup(page)).toHaveCount(0);
    await expect(field(page)).toHaveValue('[[read]]');
});
