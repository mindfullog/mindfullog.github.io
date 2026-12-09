import { test, expect } from '@playwright/test';
import { today, depths, blockNamed, day, storedTexts } from './helpers.js';

const toast = page => page.getByRole('status');
const navLink = (page, name) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name });
const glyphOf = block => block.getByTestId('glyph').evaluate(el => getComputedStyle(el, '::before').content.slice(1, -1));

// Enter after a task pre-fills `. `, which `fill` replaces; tabs indent (positive) or outdent (negative) after the line.
async function outline(page, lines) {
    for (const [index, [text, tabs]] of lines.entries()) {
        if (index > 0) await page.keyboard.press('Enter');
        await page.locator('textarea').fill(text);
        for (let i = 0; i < tabs; i++) await page.keyboard.press('Tab');
        for (let i = 0; i < -tabs; i++) await page.keyboard.press('Shift+Tab');
    }
}

test('slice 03 demo: signifiers, Cmd-Enter, "/" popup, notes, completing a parent with sub-tasks', async ({ page }) => {
    const problems = [];
    page.on('console', msg => { if (msg.type() === 'error') problems.push(msg.text()); });
    page.on('pageerror', err => problems.push(err.message));
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    const textarea = page.locator('textarea');
    const row = index => page.getByTestId('block').nth(index);

    // 1. `. buy milk` renders as a bullet; Cmd-Enter turns it to a cross and back.
    await page.keyboard.type('. buy milk');
    await page.keyboard.press('Enter');
    await expect(textarea).toHaveValue('. ');
    expect(await glyphOf(row(0))).toBe('•');
    await expect(row(0).locator('.block-view')).toHaveText('buy milk');
    await row(0).click();
    await page.keyboard.press('Control+Enter');
    await expect(textarea).toHaveValue('x buy milk');
    await row(1).click();
    expect(await glyphOf(row(0))).toBe('×');
    await row(0).click();
    await page.keyboard.press('Control+Enter');
    await expect(textarea).toHaveValue('. buy milk');
    await row(1).click();
    expect(await glyphOf(row(0))).toBe('•');

    // 2. "/" then "task" from the popup gives the line `. `.
    await expect(textarea).toHaveValue('. ');
    await textarea.fill('/');
    await expect(page.getByTestId('completion')).toBeVisible();
    await page.getByTestId('completion').getByRole('option', { name: '/task' }).click();
    await expect(textarea).toHaveValue('. ');
    await expect(page.getByTestId('completion')).toHaveCount(0);
    await page.keyboard.type('pay rent');
    await expect(textarea).toHaveValue('. pay rent');

    // 3. `- o well` stays a note.
    await page.keyboard.press('Enter');
    await textarea.fill('- o well');
    await page.keyboard.press('Enter');
    await textarea.fill('');
    await expect(page.getByTestId('block')).toHaveCount(4);
    expect(await glyphOf(row(2))).toBe('–');
    await expect(row(2).locator('.block-view')).toHaveText('o well');

    // 4. A parent with 2 open sub-tasks: completing it shows the toast; "Complete them too" completes both.
    await outline(page, [['. parent', 0], ['. one', 1], ['. two', 0]]);
    expect(await depths(page)).toEqual([0, 0, 0, 0, 1, 1]);
    await blockNamed(page, 'parent').click();
    await page.keyboard.press('Control+Enter');
    await expect(textarea).toHaveValue('x parent');
    await expect(toast(page)).toContainText('2 open sub-tasks');
    await toast(page).getByRole('button', { name: 'Complete them too' }).click();
    await expect(toast(page)).toBeHidden();
    await expect.poll(() => storedTexts(page, today().title)).toEqual(['. buy milk', '. pay rent', '- o well', 'x one', 'x parent', 'x two'].sort());
    await blockNamed(page, 'o well').click();
    expect(await glyphOf(blockNamed(page, 'one'))).toBe('×');
    expect(await glyphOf(blockNamed(page, 'two'))).toBe('×');
    expect(problems).toEqual([]);
});

test('slice 03 demo: the Tasks screen lists open tasks from today and yesterday, and editing one changes its page', async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 5, 14, 10, 0) });
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await outline(page, [['. yesterday task', 0], ['x yesterday done', 0], ['yesterday note', 0]]);
    await expect.poll(() => storedTexts(page, '2026-06-14')).toEqual(['. yesterday task', 'x yesterday done', 'yesterday note']);

    await page.clock.setFixedTime(new Date(2026, 5, 15, 10, 0));
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^2026-06-15/);
    await expect(page.locator('textarea')).toBeFocused();
    await outline(page, [['. today task', 0], ['today note', 0]]);
    await expect.poll(() => storedTexts(page, '2026-06-15')).toEqual(['. today task', 'today note']);

    await navLink(page, 'Tasks').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tasks');
    const tasks = page.getByTestId('task');
    await expect(tasks).toHaveCount(2);
    expect(await tasks.locator('.block-view').allInnerTexts()).toEqual(['today task', 'yesterday task']);
    await expect(tasks.getByTestId('task-page')).toHaveText(['2026-06-15', '2026-06-14']);

    await tasks.filter({ hasText: 'yesterday task' }).locator('.block-view').click();
    await expect(tasks.locator('textarea')).toBeFocused();
    await page.keyboard.press('End');
    await page.keyboard.type(' edited');
    await expect.poll(() => storedTexts(page, '2026-06-14')).toEqual(['. yesterday task edited', 'x yesterday done', 'yesterday note']);

    await navLink(page, 'Journal').click();
    await expect(day(page, '2026-06-15').getByTestId('block')).toHaveText(['today task', 'today note']);
    await page.mouse.wheel(0, 100000);
    await expect(day(page, '2026-06-14').getByTestId('block').first()).toHaveText('yesterday task edited');
});
