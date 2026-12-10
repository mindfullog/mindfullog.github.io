import { test, expect } from './fixtures.js';
import { today, texts, reload, loadControlled } from './helpers.js';

test('slice 01 demo: type, edit, delete, reload, then reload offline', async ({ page, context }) => {
    const problems = [];
    page.on('console', msg => { if (msg.type() === 'error' && !msg.text().startsWith('WebSocket connection')) problems.push(msg.text()); });
    page.on('pageerror', err => problems.push(err.message));
    await loadControlled(page);
    await expect(page.locator('textarea')).toBeFocused();

    const { shown } = today();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(new RegExp(`^${shown}`));

    await page.keyboard.type('one');
    await page.keyboard.press('Enter');
    await page.keyboard.type('two');
    await page.keyboard.press('Enter');
    await page.keyboard.type('three');
    expect(await texts(page)).toEqual(['one', 'two', 'three']);

    await page.getByTestId('block').filter({ hasText: 'two' }).click();
    await expect(page.locator('textarea')).toHaveValue('two');
    await page.keyboard.type(' edited');
    await page.getByTestId('block').filter({ hasText: 'three' }).click();
    await expect(page.locator('textarea')).toHaveValue('three');
    for (let i = 0; i < 5; i++) await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    expect(await texts(page)).toEqual(['one', 'two edited']);

    await reload(page);
    await expect(page.getByTestId('block')).toHaveCount(3);
    expect(await texts(page)).toEqual(['one', 'two edited']);

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(new RegExp(`^${shown}`));
    await expect(page.getByTestId('block')).toHaveCount(3);
    expect(await texts(page)).toEqual(['one', 'two edited']);
    expect(problems).toEqual([]);
});
