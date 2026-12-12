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

test('a background pattern shows behind every screen and survives a reload', async ({ page }) => {
    await page.goto('/#/settings');
    const html = page.locator('html');
    const layer = () => page.evaluate(() => {
        const style = getComputedStyle(document.body, '::before');
        return { content: style.content, position: style.position, mask: style.maskImage || style.webkitMaskImage, opacity: Number(style.opacity) };
    });

    await expect(page.getByTestId('background-setting')).toHaveValue('none');
    expect((await layer()).content).toBe('none');
    for (const name of ['dotted', 'lined', 'doodles', 'stamps']) {
        await page.getByTestId('background-setting').selectOption(name);
        await expect(html).toHaveAttribute('data-background', name);
        const shown = await layer();
        expect(shown.position).toBe('fixed');
        expect(shown.mask).not.toBe('none');
        expect(shown.opacity).toBeLessThan(0.3);
    }
    await expect(page.getByTestId('background-setting').locator('option[value=image]')).toBeDisabled();

    await reload(page);
    await expect(html).toHaveAttribute('data-background', 'stamps');
    await page.goto('/#/tasks');
    expect((await layer()).content).not.toBe('none');
});

test('a chosen image becomes a faint background, scaled down to fit on the device', async ({ page }) => {
    await page.goto('/#/settings');
    const png = await page.evaluate(async () => {
        const canvas = Object.assign(document.createElement('canvas'), { width: 3200, height: 1800 });
        const context = canvas.getContext('2d');
        context.fillStyle = '#3a7'; context.fillRect(0, 0, 3200, 1800);
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        return [...new Uint8Array(await blob.arrayBuffer())];
    });
    await page.getByTestId('background-image').setInputFiles({ name: 'meadow.png', mimeType: 'image/png', buffer: Buffer.from(png) });
    await expect(page.locator('html')).toHaveAttribute('data-background', 'image');
    await expect(page.getByTestId('background-setting')).toHaveValue('image');
    const size = await page.evaluate(() => new Promise(resolve => {
        const image = new Image();
        image.onload = () => resolve([image.width, image.height]);
        image.src = localStorage.getItem('background-image');
    }));
    expect(size).toEqual([1600, 900]);
    expect(await page.evaluate(() => getComputedStyle(document.body, '::before').backgroundImage)).toContain('data:image/jpeg');

    await page.getByTestId('background-image').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') });
    await expect(page.getByTestId('background-message')).toHaveText('That file is not an image this browser can read');
    await expect(page.locator('html')).toHaveAttribute('data-background', 'image');

    await page.getByTestId('background-setting').selectOption('none');
    await expect(page.locator('html')).not.toHaveAttribute('data-background');
    expect(await page.evaluate(() => localStorage.getItem('background-image'))).not.toBeNull();
});
