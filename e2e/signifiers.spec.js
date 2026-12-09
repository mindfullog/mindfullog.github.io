import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
});

const lines = ['. buy milk', '- o well', '* . call bank'];

// The glyph is generated content (::before of the glyph element), so it is never part of the block's text.
const glyphOf = block => block.getByTestId('glyph').evaluate(el => getComputedStyle(el, '::before').content.slice(1, -1));
const shown = async block => `${await glyphOf(block)} ${await block.locator('.block-view').innerText()}`;

// Enter after a task starts a new task, so each line replaces what the new block starts with; the last Enter leaves an empty block.
async function typeLines(page, texts) {
    for (const [index, text] of texts.entries()) {
        if (index > 0) await page.keyboard.press('Enter');
        await page.locator('textarea').fill(text);
    }
    await page.keyboard.press('Enter');
    await page.locator('textarea').fill('');
}

test('a task renders as a bullet glyph, a forced note as a dash, a priority task with a star', async ({ page }) => {
    await typeLines(page, lines);
    const [task, note, priority] = await page.getByTestId('block').all();
    expect(await shown(task)).toBe('• buy milk');
    expect(await shown(note)).toBe('– o well');
    expect(await shown(priority)).toBe('★• call bank');
    await expect(page.getByTestId('block')).toHaveCount(4);
});

test('every signifier has its glyph, and cancelled text is struck through', async ({ page }) => {
    const cases = [['plain', '–', 'plain'], ['- a note', '–', 'a note'], ['. task', '•', 'task'], ['x done', '×', 'done'], ['> moved', '›', 'moved'], ['o party', '○', 'party'], ['! idea', '!', 'idea'], ['~ dropped', '•', 'dropped']];
    await typeLines(page, cases.map(([text]) => text));
    for (const [index, [, glyph, rest]] of cases.entries()) {
        const block = page.getByTestId('block').nth(index);
        expect(await glyphOf(block)).toBe(glyph);
        await expect(block.locator('.block-view')).toHaveText(rest);
    }
    const decoration = part => part.evaluate(el => getComputedStyle(el).textDecorationLine);
    const cancelled = page.getByTestId('block').nth(7);
    expect(await decoration(cancelled.getByTestId('glyph'))).toBe('line-through');
    expect(await decoration(cancelled.locator('.block-view'))).toBe('line-through');
    expect(await decoration(page.getByTestId('block').nth(2).locator('.block-view'))).toBe('none');
});

test('a done task is muted compared with an open one', async ({ page }) => {
    await typeLines(page, ['. open', 'x finished']);
    const colour = block => block.locator('.block-view').evaluate(el => getComputedStyle(el).color);
    expect(await colour(page.getByTestId('block').nth(1))).not.toBe(await colour(page.getByTestId('block').nth(0)));
});

test('the focused block shows its raw text instead of a glyph', async ({ page }) => {
    await typeLines(page, lines);
    await page.getByTestId('block').nth(2).click();
    await expect(page.locator('textarea')).toHaveValue('* . call bank');
    await expect(page.getByTestId('block').nth(2).getByTestId('glyph')).toHaveCount(0);
    expect(await shown(page.getByTestId('block').nth(0))).toBe('• buy milk');
});

test('glyphs come back after a reload', async ({ page }) => {
    await typeLines(page, lines);
    await page.getByTestId('block').first().click();
    await expect.poll(() => page.evaluate(async () => {
        const { blocksOfPage } = await import('/src/store.js');
        const { pageId, journalTitle } = await import('/src/records.js');
        return (await blocksOfPage(pageId(journalTitle(new Date())))).map(block => block.data.text);
    })).toEqual(lines);
    await page.reload();
    const blocks = page.getByTestId('block');
    await expect(blocks).toHaveCount(3);
    expect(await shown(blocks.nth(0))).toBe('• buy milk');
    expect(await shown(blocks.nth(1))).toBe('– o well');
    expect(await shown(blocks.nth(2))).toBe('★• call bank');
});

test('HTML in a task is still sanitised and the glyph is not part of the markdown', async ({ page }) => {
    await page.evaluate(() => { window.hacked = []; });
    await typeLines(page, ['. <img src=x onerror="window.hacked.push(1)"> <b>bold</b>']);
    const block = page.getByTestId('block').first();
    expect(await glyphOf(block)).toBe('•');
    await expect(block.locator('.block-view b')).toHaveText('bold');
    expect(await block.locator('.block-view').innerHTML()).not.toContain('onerror');
    expect(await page.evaluate(() => window.hacked)).toEqual([]);
    await expect(block.locator('.block-view [data-testid=glyph]')).toHaveCount(0);
    await expect(block).toHaveText('bold');
});

test('a multi-line task renders its signifier once and the later lines unchanged', async ({ page }) => {
    await page.keyboard.type('. first');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('. second');
    await page.keyboard.press('Enter');
    const block = page.getByTestId('block').first();
    expect(await glyphOf(block)).toBe('•');
    expect(await block.locator('.block-view').evaluate(el => el.innerText.split('\n'))).toEqual(['first', '. second']);
});

test('glyphs sit before the text and nothing overflows horizontally', async ({ page }) => {
    await typeLines(page, lines);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    for (const block of (await page.getByTestId('block').all()).slice(0, lines.length)) {
        const glyph = await block.getByTestId('glyph').boundingBox();
        const text = await block.locator('.block-view').boundingBox();
        expect(glyph.x + glyph.width).toBeLessThanOrEqual(text.x + 1);
        expect(Math.abs(glyph.y - text.y)).toBeLessThanOrEqual(6);
    }
});
