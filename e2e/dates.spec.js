import { test, expect } from '@playwright/test';
import { storedTexts } from './helpers.js';

// Wednesday 2026-12-09, so "fri" is 2026-12-11.
const TODAY = new Date(2026, 11, 9, 10, 0);

test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
});

const chips = page => page.locator('.date-chip');

test('a date after the signifier shows as a chip with its time when the block loses focus, and the block stays on today', async ({ page }) => {
    await page.keyboard.type('o fri 14:30 dentist');
    await expect(chips(page)).toHaveCount(0);
    await page.keyboard.press('Enter');

    const block = page.getByTestId('block').first();
    await expect(chips(page)).toHaveText('2026-12-11 14:30');
    await expect(block.locator('.block-view')).toHaveText('2026-12-11 14:30dentist');
    await expect(block.getByTestId('glyph')).toBeVisible();
    await expect.poll(() => storedTexts(page, '2026-12-09')).toContain('o fri 14:30 dentist');
    await expect(page.locator('[data-testid=day]')).toHaveCount(1);
    await expect(page.locator('[data-testid=day]')).toHaveAttribute('data-title', '2026-12-09');

    await page.reload();
    await expect(chips(page)).toHaveText('2026-12-11 14:30');
    await expect(page.locator('[data-testid=day]').first().getByTestId('block').first().locator('.block-view')).toContainText('dentist');
});

test('focusing the block shows the raw text again, and text that is not at the date position gets no chip', async ({ page }) => {
    await page.keyboard.type('. 2027 Mar 14 renew passport');
    await page.keyboard.press('Enter');
    await page.keyboard.type('buy milk tomorrow');
    await page.keyboard.press('Enter');
    await expect(chips(page)).toHaveText('2027-03-14');

    await page.getByTestId('block').first().locator('.block-view').click();
    await expect(page.locator('textarea')).toHaveValue('. 2027 Mar 14 renew passport');
    await expect(chips(page)).toHaveCount(0);
});
