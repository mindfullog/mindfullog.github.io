import { test, expect } from '@playwright/test';
import { storedTexts } from './helpers.js';

// Wednesday 2026-12-09.
const TODAY = new Date(2026, 11, 9, 10, 0);
const LINES = ['. buy milk', '. 2026-12-01 pay rent', '. 2026-12-09 call bank @phone', '. 2027 Mar 14 renew passport', '. 2026 Nov file taxes'];

const group = (page, name) => page.locator(`[data-testid=task-group][data-group=${name}]`);
const tasksIn = (page, name) => group(page, name).getByTestId('task').locator('.block-view').allInnerTexts();

test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    for (const [index, line] of LINES.entries()) {
        if (index > 0) {
            await page.keyboard.press('Enter');
            await page.keyboard.press('Enter');
        }
        await page.keyboard.type(line);
    }
    await expect.poll(() => storedTexts(page, '2026-12-09')).toHaveLength(LINES.length);
    await page.reload();
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Tasks' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tasks');
});

test('open tasks are grouped as overdue, today, upcoming and undated by their date', async ({ page }) => {
    await expect(page.getByTestId('task-group').getByRole('heading')).toHaveText(['Overdue', 'Today', 'Upcoming', 'Undated']);
    await expect(group(page, 'overdue').getByTestId('task')).toHaveCount(2);
    expect(await tasksIn(page, 'overdue')).toEqual(['11/2026file taxes', '01/12/2026pay rent']);
    expect(await tasksIn(page, 'today')).toEqual(['09/12/2026call bank @phone']);
    expect(await tasksIn(page, 'upcoming')).toEqual(['14/03/2027renew passport']);
    expect(await tasksIn(page, 'undated')).toEqual(['buy milk']);
});

test('a marker filter keeps the grouping and drops the groups it empties', async ({ page }) => {
    await page.getByTestId('task-filter-item').filter({ hasText: '@phone' }).click();
    await expect(page.getByTestId('task-group')).toHaveCount(1);
    expect(await tasksIn(page, 'today')).toEqual(['09/12/2026call bank @phone']);
});
