import { test, expect } from '@playwright/test';
import { day, seedDay, storedTexts } from './helpers.js';

// Wednesday 2026-12-09, so "fri" is 2026-12-11.
const TODAY = new Date(2026, 11, 9, 10, 0);

test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
});

const section = page => page.getByTestId('scheduled-here');
const items = page => page.getByTestId('scheduled');
const openPage = (page, title) => page.evaluate(title => { location.hash = `#/page/${title}`; }, title);

test('an event typed today shows under Scheduled here on its day, editable in place', async ({ page }) => {
    await page.keyboard.type('o fri 14:30 dentist');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedTexts(page, '2026-12-09')).toContain('o fri 14:30 dentist');
    await expect(section(page).filter({ visible: true })).toHaveCount(0);

    await openPage(page, '2026-12-11');
    await expect(page.getByTestId('page-title')).toHaveText('11/12/2026');
    await expect(section(page).filter({ visible: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Scheduled here' }).filter({ visible: true })).toBeVisible();
    await expect(items(page).filter({ visible: true })).toHaveCount(1);
    await expect(items(page).filter({ visible: true })).toContainText('dentist');
    await expect(items(page).filter({ visible: true }).locator('.date-chip')).toHaveText('11/12/2026 14:30');
    await expect(items(page).filter({ visible: true }).getByTestId('scheduled-page')).toHaveText('09/12/2026');

    await items(page).filter({ visible: true }).locator('.block-view').click();
    const editor = items(page).locator('textarea');
    await expect(editor).toHaveValue('o fri 14:30 dentist');
    await page.keyboard.press('End');
    await page.keyboard.type(' with Dr Rao');
    await expect.poll(() => storedTexts(page, '2026-12-09')).toEqual(['o fri 14:30 dentist with Dr Rao']);

    await page.reload();
    await expect(items(page).filter({ visible: true })).toContainText('dentist with Dr Rao');
});

test('the section is hidden on a day with nothing scheduled', async ({ page }) => {
    await page.keyboard.type('o fri dentist');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedTexts(page, '2026-12-09')).toEqual(['o fri dentist']);
    await openPage(page, '2026-12-12');
    await expect(page.getByTestId('page-title')).toHaveText('12/12/2026');
    await expect(section(page).filter({ visible: true })).toHaveCount(0);
});

test('today\'s header lists blocks from other days dated today, on a screen without sideways scroll', async ({ page }) => {
    await seedDay(page, '2026-12-08', ['. 2026-12-09 pay rent', '. 2026-12-10 next day', 'o 10:00 undated event'], 1700000000000);
    await page.reload();

    const header = day(page, '2026-12-09');
    await expect(header.getByTestId('scheduled')).toHaveCount(1);
    await expect(header.getByTestId('scheduled')).toContainText('pay rent');
    await expect(header.getByTestId('scheduled-page')).toHaveText('08/12/2026');
    await expect(day(page, '2026-12-08').getByTestId('scheduled')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
