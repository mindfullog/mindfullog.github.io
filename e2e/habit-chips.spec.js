import { test, expect } from '@playwright/test';
import { today, storedTexts } from './helpers.js';

const TITLE = today().title;

const seedHabit = (page, name, text) => page.evaluate(async ([name, text]) => {
    const { putRecord } = await import('/src/store.js');
    const title = `habits/${name}`;
    await putRecord({ id: `page:${title}`, type: 'page', hlc: '0000000001000-0000-seed', base: null, deleted: false, data: { title, kind: 'named', createdAt: '2026-12-09T09:00:00.000Z' } });
    await putRecord({ id: `B-${name}`, type: 'block', hlc: '0000000002000-0000-seed', base: null, deleted: false, data: { pageId: `page:${title}`, parentId: null, order: 'n', text, createdAt: '2026-12-09T09:00:00.000Z' } });
}, [name, text]);

const chips = page => page.getByTestId('habit-chips').filter({ visible: true });
const chip = (page, name) => page.getByTestId('habit-chip').filter({ hasText: new RegExp(`^${name}$`) });

test('slice 10: today shows chips for boolean habits with no entry; a tap adds the entry and hides the chip', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await expect(chips(page)).toHaveCount(0);

    await seedHabit(page, 'read', 'type:: boolean');
    await seedHabit(page, 'floss', 'type:: boolean');
    await seedHabit(page, 'water', 'type:: quantified\nparams:: ml');
    await page.reload();

    await expect(chips(page)).toHaveCount(1);
    await expect(page.getByTestId('habit-chip')).toHaveText(['floss', 'read']);
    await expect(chip(page, 'water')).toHaveCount(0);

    await chip(page, 'read').click();
    await expect(chip(page, 'read')).toHaveCount(0);
    await expect(page.getByTestId('habit-chip')).toHaveText(['floss']);
    await expect.poll(() => storedTexts(page, TITLE)).toEqual(['= read']);

    await chip(page, 'floss').click();
    await expect(chips(page)).toHaveCount(0);
    await expect.poll(() => storedTexts(page, TITLE)).toEqual(['= floss', '= read']);
    await page.reload();
    await expect(chips(page)).toHaveCount(0);
    await expect(page.getByTestId('day').first().getByTestId('block')).toHaveCount(2);
});

test('slice 10: a habit page created elsewhere gives a chip when back on today', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.evaluate(() => { location.hash = '#/page/habits/stretch'; });
    await expect(page.getByTestId('page-title')).toHaveText('habits/stretch');
    await seedHabit(page, 'stretch', 'type:: boolean');
    await page.evaluate(() => { location.hash = ''; });
    await expect(chip(page, 'stretch')).toBeVisible();
});
