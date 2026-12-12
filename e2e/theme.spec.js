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

test('an accent preset or a custom hue recolours the app, follows the theme and survives a reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/#/settings');
    const html = page.locator('html');
    const accent = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--c-accent').trim());
    const themeColor = () => page.locator('meta[name="theme-color"]').getAttribute('content');

    await expect(page.getByTestId('accent-setting')).toHaveValue('blue');
    expect(await accent()).toBe('10 98 214');
    await expect(page.getByTestId('accent-hue')).toHaveCount(0);

    await page.getByTestId('accent-setting').selectOption('violet');
    await expect(html).toHaveAttribute('data-accent', 'violet');
    expect(await accent()).toBe('109 40 217');
    expect(await themeColor()).toBe('rgb(109, 40, 217)');
    await page.getByTestId('theme-setting').selectOption('dark');
    expect(await accent()).toBe('167 139 250');

    await page.getByTestId('accent-setting').selectOption('custom');
    await expect(html).not.toHaveAttribute('data-accent');
    await page.getByTestId('accent-hue').fill('60');
    const darkYellow = await accent();
    await page.getByTestId('theme-setting').selectOption('light');
    const lightYellow = await accent();
    expect(lightYellow).not.toBe(darkYellow);
    expect(await page.evaluate(rgb => globalThis.appearance.contrast(rgb.split(' ').map(Number), [255, 255, 255]), lightYellow)).toBeGreaterThanOrEqual(4.5);

    await reload(page);
    await expect(page.getByTestId('accent-setting')).toHaveValue('custom');
    await expect(page.getByTestId('accent-hue')).toHaveValue('60');
    expect(await accent()).toBe(lightYellow);

    await page.getByTestId('accent-setting').selectOption('blue');
    expect(await accent()).toBe('10 98 214');
    expect(await page.evaluate(() => localStorage.getItem('accent'))).toBeNull();
});
