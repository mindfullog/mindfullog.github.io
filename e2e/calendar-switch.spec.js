import { test, expect } from '@playwright/test';

const goTo = (page, hash) => page.evaluate(hash => { location.hash = hash; }, hash);

test('switching between Journal and Calendar many times keeps the calendar laid out', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    for (const line of ['o 10:00 standup', 'o 14:00-15:00 review', 'notes']) {
        await page.keyboard.type(line);
        await page.keyboard.press('Enter');
    }
    const calendar = page.getByTestId('calendar-screen');
    for (const name of ['Week', 'Month']) {
        await goTo(page, '#/calendar');
        await calendar.getByRole('button', { name, exact: true }).click();
        const nav = page.getByRole('navigation', { name: 'Main' });
        for (let i = 0; i < 6; i++) {
            await nav.getByRole('link', { name: 'Journal' }).click();
            await page.waitForTimeout(i * 40);
            await nav.getByRole('link', { name: 'Calendar' }).click();
            await page.waitForTimeout(i * 40);
        }
        await page.waitForTimeout(300);
        const widths = await calendar.locator('.fc-col-header-cell').evaluateAll(cells => cells.map(cell => cell.getBoundingClientRect().width));
        expect(widths.length).toBe(7);
        for (const width of widths) expect(width).toBeGreaterThan(20);
    }
});
