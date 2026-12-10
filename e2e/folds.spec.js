import { test, expect } from '@playwright/test';
import { day, expandDay, seedDay, reload } from './helpers.js';

const TODAY = new Date(2026, 5, 15, 10, 0);

test('a block with children folds and unfolds, and the fold survives a reload', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('parent');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.type('child');
    const child = page.getByTestId('block').filter({ hasText: 'child' });
    const fold = page.getByTestId('block').filter({ hasText: 'parent' }).getByTestId('block-fold');

    await fold.click();
    await expect(child).toBeHidden();
    await reload(page);
    await expect(child).toBeHidden();
    await fold.click();
    await expect(child).toBeVisible();
});

test('days before today start collapsed, today starts open, and a day toggles', async ({ page }) => {
    await page.clock.install({ time: TODAY });
    await page.goto('/');
    await seedDay(page, '2026-06-14', ['yesterday note'], 1700000000000);
    await page.reload();
    const note = day(page, '2026-06-14').getByTestId('block');
    await expect(day(page, '2026-06-14').getByTestId('day-fold')).toHaveAttribute('aria-expanded', 'false');
    await expect(note).toBeHidden();
    await expect(day(page, '2026-06-15').getByTestId('day-fold')).toHaveAttribute('aria-expanded', 'true');
    await expandDay(page, '2026-06-14');
    await expect(note).toBeVisible();
});

test('a new blank block is focused on load when the last one has text', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('kept');
    await reload(page);
    await expect(page.locator('textarea')).toBeFocused();
    await expect(page.locator('textarea')).toHaveValue('');
    await expect(page.getByTestId('block')).toHaveCount(2);
});
