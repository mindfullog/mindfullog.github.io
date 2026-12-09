import { test, expect } from '@playwright/test';
import { undo } from './helpers.js';

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
});

const toggle = page => page.keyboard.press('Control+Enter');
const glyphOf = block => block.getByTestId('glyph').evaluate(el => getComputedStyle(el, '::before').content.slice(1, -1));

const stored = page => page.evaluate(async () => {
    const { blocksOfPage } = await import('/src/store.js');
    const { pageId, journalTitle } = await import('/src/records.js');
    const blocks = await blocksOfPage(pageId(journalTitle(new Date())));
    return blocks.sort((a, b) => (a.data.order < b.data.order ? -1 : 1)).map(block => ({ text: block.data.text, stateAt: block.data.stateAt }));
});

const storedTexts = async page => (await stored(page)).map(block => block.text);

test('Cmd-Enter turns a task to done and back, keeps the caret, and stamps stateAt each time', async ({ page }) => {
    const textarea = page.locator('textarea');
    await page.keyboard.type('. buy milk');
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft');

    await toggle(page);
    await expect(textarea).toHaveValue('x buy milk');
    await expect.poll(async () => (await stored(page))[0].text).toBe('x buy milk');
    const first = (await stored(page))[0].stateAt;
    expect(Date.parse(first)).toBeGreaterThan(Date.now() - 60_000);

    await page.waitForTimeout(5);
    await toggle(page);
    await expect(textarea).toHaveValue('. buy milk');
    await expect.poll(async () => (await stored(page))[0].stateAt).not.toBe(first);

    await page.keyboard.type('_');
    await expect(textarea).toHaveValue('. buy _milk');
});

test('the toggled task shows as done then open when unfocused', async ({ page }) => {
    await page.keyboard.type('. buy milk');
    await toggle(page);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('block').first().locator('.block-view')).toHaveText('buy milk');
    expect(await glyphOf(page.getByTestId('block').first())).toBe('×');
    await page.getByTestId('block').first().click();
    await toggle(page);
    await page.getByTestId('block').nth(1).click();
    expect(await glyphOf(page.getByTestId('block').first())).toBe('•');
});

test('Cmd-Enter keeps priority and leaves notes, events and cancelled tasks alone', async ({ page }) => {
    const textarea = page.locator('textarea');
    await textarea.fill('* . call bank');
    await toggle(page);
    await expect(textarea).toHaveValue('* x call bank');
    for (const text of ['a note', 'o party', '~ dropped', '* priority note']) {
        await textarea.fill(text);
        await toggle(page);
        await expect(textarea).toHaveValue(text);
    }
});

test('Cmd-Z undoes one toggle at a time', async ({ page }) => {
    await page.keyboard.type('. buy milk');
    await toggle(page);
    await toggle(page);
    await toggle(page);
    await expect(page.locator('textarea')).toHaveValue('x buy milk');
    await undo(page);
    await expect(page.locator('textarea')).toHaveValue('. buy milk');
    await undo(page);
    await expect(page.locator('textarea')).toHaveValue('x buy milk');
    await expect.poll(() => storedTexts(page)).toEqual(['x buy milk']);
});

test('a toggle is saved at once and survives a reload', async ({ page }) => {
    await page.keyboard.type('. buy milk');
    await toggle(page);
    await expect.poll(() => storedTexts(page)).toEqual(['x buy milk']);
    await page.keyboard.press('Enter');
    await page.keyboard.type('after');
    await expect.poll(() => storedTexts(page)).toEqual(['x buy milk', '. after']);
    await page.reload();
    await expect(page.getByTestId('block').first().locator('.block-view')).toHaveText('buy milk');
    expect(await glyphOf(page.getByTestId('block').first())).toBe('×');
});

test('Enter after a task starts a task, and Enter on the empty one leaves a plain empty block', async ({ page }) => {
    const textarea = page.locator('textarea');
    await page.keyboard.type('. a');
    await page.keyboard.press('Enter');
    await expect(textarea).toHaveValue('. ');
    await page.keyboard.type('b');
    await page.keyboard.press('Enter');
    await expect(textarea).toHaveValue('. ');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('block')).toHaveCount(3);
    await expect(textarea).toHaveValue('');
    await page.keyboard.type('plain');
    await page.keyboard.press('Enter');
    await expect(textarea).toHaveValue('');
    await expect.poll(() => storedTexts(page)).toEqual(['. a', '. b', 'plain']);
});

test('Enter on a done task also continues with an open task, and a priority task continues without the star', async ({ page }) => {
    const textarea = page.locator('textarea');
    await page.keyboard.type('x finished');
    await page.keyboard.press('Enter');
    await expect(textarea).toHaveValue('. ');
    await page.keyboard.type('* . urgent');
    await page.keyboard.press('Enter');
    await expect(textarea).toHaveValue('. ');
});

test('Enter on a block holding only a priority task signifier clears it', async ({ page }) => {
    const textarea = page.locator('textarea');
    await page.keyboard.type('* . ');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('block')).toHaveCount(1);
    await expect(textarea).toHaveValue('');
});
