import { test, expect } from '@playwright/test';
import { day, seedDay, storedTexts, loadControlled, today, texts } from './helpers.js';

const TODAY = new Date(2026, 5, 15, 10, 0);
const YESTERDAY = new Date(2026, 5, 14, 10, 0);

const navLink = (page, name) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name });
const tasks = page => page.getByTestId('task');
const taskTexts = page => tasks(page).locator('.block-view').allInnerTexts();
const glyphOf = task => task.getByTestId('glyph').evaluate(el => getComputedStyle(el, '::before').content.slice(1, -1));

async function typeLines(page, texts) {
    for (const [index, text] of texts.entries()) {
        if (index > 0) {
            await page.keyboard.press('Enter');
            if (/^(\* )?[.x] /.test(texts[index - 1])) await page.keyboard.press('Enter');
        }
        await page.keyboard.type(text);
    }
}

test('open tasks typed today and yesterday are listed, newest day first, and done ones are not', async ({ page }) => {
    await page.clock.install({ time: YESTERDAY });
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await typeLines(page, ['. task yesterday', 'x yesterday done', 'a yesterday note']);
    await expect.poll(() => storedTexts(page, '2026-06-14')).toEqual(['. task yesterday', 'a yesterday note', 'x yesterday done']);

    await page.clock.setFixedTime(TODAY);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^15\/06\/2026/);
    await expect(page.locator('textarea')).toBeFocused();
    await typeLines(page, ['. task today', '> moved on', '. second task today']);
    await expect.poll(() => storedTexts(page, '2026-06-15')).toEqual(['. second task today', '. task today', '> moved on']);

    await navLink(page, 'Tasks').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tasks');
    await expect(tasks(page)).toHaveCount(3);
    expect(await taskTexts(page)).toEqual(['task today', 'second task today', 'task yesterday']);
    await expect(tasks(page).getByTestId('task-page')).toHaveText(['15/06/2026', '15/06/2026', '14/06/2026']);
    expect(await glyphOf(tasks(page).first())).toBe('•');
    await expect(page.getByTestId('tasks-empty')).toBeHidden();
});

test('a priority task shows its star and the text is rendered as markdown', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await typeLines(page, ['* . **call** the bank']);
    await expect.poll(() => page.evaluate(async () => (await (await import('/src/store.js')).allRecords('block')).length)).toBe(1);
    await navLink(page, 'Tasks').click();
    await expect(tasks(page)).toHaveCount(1);
    expect(await glyphOf(tasks(page))).toBe('★•');
    await expect(tasks(page).locator('.block-view strong')).toHaveText('call');
    await expect(tasks(page).locator('.block-view')).toHaveText('call the bank');
});

test('with no open tasks the Tasks screen says so', async ({ page }) => {
    await page.goto('/');
    await navLink(page, 'Tasks').click();
    await expect(page.getByTestId('tasks-empty')).toBeVisible();
    await expect(tasks(page)).toHaveCount(0);
});

test('the Tasks link marks the current screen, and Back and Forward switch screens', async ({ page }) => {
    await page.goto('/');
    await expect(navLink(page, 'Journal')).toHaveAttribute('aria-current', 'page');
    await expect(navLink(page, 'Tasks')).not.toHaveAttribute('aria-current');

    await navLink(page, 'Tasks').click();
    await expect(navLink(page, 'Tasks')).toHaveAttribute('aria-current', 'page');
    await expect(navLink(page, 'Journal')).not.toHaveAttribute('aria-current');
    await expect(page.getByTestId('day')).toBeHidden();

    await page.goBack();
    await expect(navLink(page, 'Journal')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('day').first()).toBeVisible();
    await expect(page.getByTestId('tasks-screen')).toBeHidden();

    await page.goForward();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tasks');
    await navLink(page, 'Journal').click();
    await expect(page.getByTestId('day').first()).toBeVisible();
});

test('switching to Tasks and back keeps what was typed on the Journal', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await typeLines(page, ['. first', 'second line']);
    await navLink(page, 'Tasks').click();
    await expect(tasks(page)).toHaveText(/first/);
    await navLink(page, 'Journal').click();
    await expect(page.getByTestId('block')).toHaveCount(2);
    expect(await texts(page)).toEqual(['first', 'second line']);
    await page.getByTestId('block').nth(1).click();
    await page.keyboard.type(' more');
    await expect.poll(() => storedTexts(page, today().title)).toEqual(['. first', 'second line more']);
});

test('a reload on the Tasks route opens Tasks, and it works offline', async ({ page, context }) => {
    await loadControlled(page);
    await expect(page.locator('textarea')).toBeFocused();
    await typeLines(page, ['. offline task']);
    await expect.poll(() => page.evaluate(async () => (await (await import('/src/store.js')).allRecords('block')).map(block => block.data.text))).toEqual(['. offline task']);
    await navLink(page, 'Tasks').click();
    await expect(tasks(page)).toHaveCount(1);

    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tasks');
    await expect(navLink(page, 'Tasks')).toHaveAttribute('aria-current', 'page');
    await expect(tasks(page)).toHaveCount(1);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tasks');
    expect(await taskTexts(page)).toEqual(['offline task']);
    await navLink(page, 'Journal').click();
    await expect(page.getByTestId('block')).toHaveCount(2);
});

test('a task\'s page title opens that day in the Journal, however far back it is', async ({ page }) => {
    await page.clock.install({ time: TODAY });
    await page.goto('/');
    await seedDay(page, '2026-06-15', Array.from({ length: 60 }, (_, i) => `today ${i + 1}`), 1700000000000);
    await seedDay(page, '2026-06-14', ['. task yesterday'], 1700000001000);
    for (let d = 1; d <= 20; d++) {
        const title = `2026-05-${String(d).padStart(2, '0')}`;
        await seedDay(page, title, [d === 1 ? '. very old task' : `note ${title}`], 1700000002000 + d * 100);
    }
    await page.reload();
    await navLink(page, 'Tasks').click();
    await expect(tasks(page)).toHaveCount(2);
    await expect(tasks(page).getByTestId('task-page')).toHaveText(['14/06/2026', '01/05/2026']);

    await tasks(page).filter({ hasText: 'task yesterday' }).getByTestId('task-page').click();
    await page.waitForTimeout(1500);
    
    await expect(page.getByRole('heading', { level: 2, name: /^14\/06\/2026/ })).toBeInViewport();
    await expect(page.getByTestId('tasks-screen')).toBeHidden();

    await page.goBack();
    await expect(page.getByTestId('tasks-screen')).toBeVisible();
    await tasks(page).filter({ hasText: 'very old task' }).getByTestId('task-page').click();
    await expect(day(page, '2026-05-01')).toHaveCount(1);
    await expect(day(page, '2026-05-01')).toBeInViewport();
    await expect(day(page, '2026-05-01').getByTestId('block')).toHaveText('very old task');
});

test('a reload on a day link opens the Journal at that day', async ({ page }) => {
    await page.clock.install({ time: TODAY });
    await page.goto('/');
    await seedDay(page, '2026-06-15', Array.from({ length: 60 }, (_, i) => `today ${i + 1}`), 1700000000000);
    await seedDay(page, '2026-06-14', ['kept'], 1700000001000);
    await page.goto('/#/journal/2026-06-14');
    await page.reload();
    await expect(day(page, '2026-06-14')).toBeInViewport();
});

test('the Tasks screen does not scroll sideways', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await typeLines(page, ['. a task with a rather long description that has to wrap onto several lines on a narrow phone screen without pushing the page sideways']);
    await expect.poll(() => page.evaluate(async () => (await (await import('/src/store.js')).allRecords('block')).length)).toBe(1);
    await navLink(page, 'Tasks').click();
    await expect(tasks(page)).toHaveCount(1);
    await expect(tasks(page)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const task = await tasks(page).boundingBox();
    expect(task.x).toBeGreaterThanOrEqual(0);
    expect(task.x + task.width).toBeLessThanOrEqual(page.viewportSize().width);
});
