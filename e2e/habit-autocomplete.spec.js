import { test, expect } from '@playwright/test';

const popup = page => page.getByTestId('completion');
const field = page => page.locator('textarea');

const seedPage = (page, title, text) => page.evaluate(async ([title, text]) => {
    const { putRecord } = await import('/src/store.js');
    const id = `page:${title}`;
    await putRecord({ id, type: 'page', hlc: '0000000001000-0000-seed', base: null, deleted: false, data: { title, kind: 'named', createdAt: '2026-12-09T09:00:00.000Z' } });
    await putRecord({ id: `B-${title}`, type: 'block', hlc: '0000000002000-0000-seed', base: null, deleted: false, data: { pageId: id, parentId: null, order: 'n', text, createdAt: '2026-12-09T09:00:00.000Z' } });
}, [title, text]);

async function seedHabits(page) {
    await seedPage(page, 'habits/water', 'type:: quantified\nparams:: amount ml');
    await seedPage(page, 'habits/walk', 'type:: boolean');
    await seedPage(page, 'habits/read', 'type:: boolean');
    await page.reload();
    await expect(field(page)).toBeFocused();
}

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(field(page)).toBeFocused();
});

test('slice 10: "= wa" offers the matching habits and choosing one gives "= water "', async ({ page }) => {
    await seedHabits(page);
    await page.keyboard.type('= wa');
    await expect(popup(page).getByRole('option')).toHaveText([/walk\s*$/, /water\s*$/]);
    await popup(page).getByRole('option', { name: /water/ }).click();
    await expect(popup(page)).toHaveCount(0);
    await expect(field(page)).toHaveValue('= water ');
    await page.keyboard.type('250');
    await expect(field(page)).toHaveValue('= water 250');
});

test('slice 10: "= " alone offers every habit, and Enter accepts without a new block', async ({ page }) => {
    await seedHabits(page);
    await page.keyboard.type('= ');
    await expect(popup(page).getByRole('option')).toHaveCount(3);
    await page.keyboard.type('re');
    await expect(popup(page).getByRole('option')).toHaveText([/read\s*$/]);
    await page.keyboard.press('Enter');
    await expect(field(page)).toHaveValue('= read ');
    await expect(page.getByTestId('block')).toHaveCount(1);
});

test('slice 10: "=" later in a block or on a later line does not open the habit popup', async ({ page }) => {
    await seedHabits(page);
    await page.keyboard.type('a = ');
    await expect(popup(page)).toHaveCount(0);
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('= ');
    await expect(popup(page)).toHaveCount(0);
});

test('slice 10: "/habit" is offered by "/", and a habit name after it gives "= <habit> "', async ({ page }) => {
    await seedHabits(page);
    await page.keyboard.type('/hab');
    await expect(popup(page).getByRole('option')).toHaveText([/\/habit\s*$/]);
    await page.keyboard.press('Enter');
    await expect(field(page)).toHaveValue('= ');
    await expect(popup(page).getByRole('option')).toHaveCount(3);
    await page.keyboard.type('wal');
    await page.keyboard.press('Enter');
    await expect(field(page)).toHaveValue('= walk ');
    await expect(page.getByTestId('block')).toHaveCount(1);
});

test('slice 10: with no habit pages the "= " popup stays closed', async ({ page }) => {
    await page.keyboard.type('= ');
    await expect(popup(page)).toHaveCount(0);
});
