import { test, expect } from './fixtures.js';

test('relays setting persists across reload', async ({ page }) => {
    page.autoRelay = false;
    await page.goto('/#/settings');
    const field = page.getByTestId('relay-setting');
    await expect(field).toHaveValue('');
    await field.fill('wss://a.example\n wss://b.example ');
    await field.blur();
    await page.reload();
    await expect(page.getByTestId('relay-setting')).toHaveValue('wss://a.example\nwss://b.example');
    expect(await page.evaluate(async () => (await import('/src/store.js')).getMeta('relays'))).toEqual(['wss://a.example', 'wss://b.example']);
});
