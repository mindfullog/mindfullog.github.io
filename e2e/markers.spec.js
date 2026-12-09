import { test, expect } from '@playwright/test';
import { storedTexts, today } from './helpers.js';

const navLink = (page, name) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name });
const tasks = page => page.getByTestId('task');
const taskTexts = page => tasks(page).locator('.block-view').allInnerTexts();

async function typeTasks(page, lines) {
    for (const [index, line] of lines.entries()) {
        if (index > 0) {
            await page.keyboard.press('Enter');
            await page.keyboard.press('Enter');
        }
        await page.keyboard.type(line);
    }
}

test('markers are links, the Tasks screen filters by one, and the filter survives a reload', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await typeTasks(page, ['. water plants @home', '. buy milk @shop +house', '. email a@b.c', '. tidy @home +house']);
    await expect.poll(() => storedTexts(page, today().title)).toHaveLength(4);

    await navLink(page, 'Tasks').click();
    await expect(tasks(page)).toHaveCount(4);
    await navLink(page, 'Journal').click();
    const marker = page.locator('[data-testid=day] a.marker', { hasText: '@shop' });
    await expect(marker).toHaveCount(1);
    await expect(page.locator('[data-testid=day] a.marker', { hasText: '@b' })).toHaveCount(0);

    await marker.click();
    await expect(page).toHaveURL(/#\/tasks\/%40shop$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tasks');
    await expect(tasks(page)).toHaveCount(1);
    expect(await taskTexts(page)).toEqual(['buy milk @shop +house']);
    await expect(page.getByTestId('task-filter-item').filter({ hasText: '@shop' })).toHaveAttribute('aria-current', 'true');

    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tasks');
    await expect(tasks(page)).toHaveCount(1);

    await page.getByTestId('task-filter-item').filter({ hasText: '@home' }).click();
    await expect(tasks(page)).toHaveCount(2);
    expect((await taskTexts(page)).sort()).toEqual(['tidy @home +house', 'water plants @home']);

    await page.getByTestId('task-filter-all').click();
    await expect(tasks(page)).toHaveCount(4);
    expect((await page.getByTestId('task-filter-item').allInnerTexts()).sort()).toEqual(['+house', '@home', '@shop']);
    await expect(navLink(page, 'Tasks')).toHaveAttribute('aria-current', 'page');
});
