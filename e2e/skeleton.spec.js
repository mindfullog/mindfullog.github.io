import { test, expect } from '@playwright/test';

test('app shell renders the heading with no console errors', async ({ page }) => {
    const problems = [];
    page.on('console', msg => { if (msg.type() === 'error') problems.push(msg.text()); });
    page.on('pageerror', err => problems.push(err.message));
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^\d{4}-\d{2}-\d{2}$/);
    expect(problems).toEqual([]);
});
