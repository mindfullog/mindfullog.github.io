import { test, expect } from './fixtures.js';
import { reload } from './helpers.js';

test('the theme setting switches between system, dark and light and survives a reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/#/settings');
    const html = page.locator('html');
    const select = page.getByTestId('theme-setting');
    const scheme = () => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);

    await expect(select).toHaveValue('system');
    await expect(html).not.toHaveAttribute('data-theme');
    expect(await scheme()).toBe('light');

    await select.selectOption('dark');
    await expect(html).toHaveAttribute('data-theme', 'dark');
    expect(await scheme()).toBe('dark');
    await reload(page);
    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByTestId('theme-setting')).toHaveValue('dark');

    await page.emulateMedia({ colorScheme: 'dark' });
    await page.getByTestId('theme-setting').selectOption('light');
    expect(await scheme()).toBe('light');

    await page.getByTestId('theme-setting').selectOption('system');
    await expect(html).not.toHaveAttribute('data-theme');
    expect(await scheme()).toBe('dark');
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull();
});
