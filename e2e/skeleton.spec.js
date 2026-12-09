import { test, expect } from '@playwright/test';

test('app shell renders the app name with no console errors', async ({ page }) => {
    const problems = [];
    page.on('console', msg => { if (msg.type() === 'error') problems.push(msg.text()); });
    page.on('pageerror', err => problems.push(err.message));
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Mindfullog' })).toBeVisible();
    expect(problems).toEqual([]);
});
