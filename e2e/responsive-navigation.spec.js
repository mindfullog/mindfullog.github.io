import { test, expect } from './fixtures.js';

test('the desktop sidebar can be hidden and shown again', async ({ page }, info) => {
    test.skip(info.project.name === 'phone', 'The sidebar toggle is a desktop control.');
    await page.goto('/');

    const navigation = page.getByRole('navigation', { name: 'Main' });
    const toggle = page.getByTestId('sidebar-toggle');
    await expect(navigation).toBeVisible();
    await expect(toggle).toHaveAccessibleName('Hide sidebar');
    await toggle.click();
    await expect(navigation).toBeHidden();
    await expect(toggle).toHaveAccessibleName('Show sidebar');
    await toggle.click();
    await expect(navigation).toBeVisible();
});

test('the mobile date picker and search control share the top row', async ({ page }, info) => {
    test.skip(info.project.name !== 'phone', 'This layout applies to the phone view.');
    await page.goto('/');

    const picker = page.locator('[data-testid="day-picker"]:visible');
    const search = page.locator('.day-picker-search:visible');
    await expect(picker).toBeVisible();
    await expect(search).toBeVisible();
    const [dateBox, searchBox] = await Promise.all([picker.locator('input[type="date"]').boundingBox(), search.boundingBox()]);
    expect(searchBox.x).toBeGreaterThan(dateBox.x);
    expect(searchBox.y).toBeLessThanOrEqual(dateBox.y + dateBox.height);
    expect(dateBox.y).toBeLessThanOrEqual(searchBox.y + searchBox.height);

    await search.click();
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible();
});
