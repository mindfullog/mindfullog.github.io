import { test, expect } from './fixtures.js';
import { addDevice, newNode, pair } from './helpers.js';

test.setTimeout(120_000);

const row = (page, name) => page.getByTestId('device-row').filter({ has: page.getByTestId('device-name').getByText(name, { exact: true }) });

async function pairedNodes(page, browser) {
    const code = await addDevice(page);
    const other = await newNode(browser);
    await pair(other, code);
    await expect(other.getByTestId('account-screen')).toHaveCount(0, { timeout: 60_000 });
    return other;
}

test('slice 14 devices: lists this device with its name, added date and marker', async ({ page }) => {
    await page.goto('/#/settings');
    await page.getByTestId('devices-link').click();
    await expect(page).toHaveURL(/#\/devices$/);
    await expect(page.getByTestId('devices-screen')).toBeVisible();
    await expect(page.getByTestId('device-row')).toHaveCount(1);
    const mine = row(page, 'Test device');
    await expect(mine.getByTestId('device-this')).toBeVisible();
    await expect(mine.getByTestId('device-added')).toHaveText(/^\d{4}-\d{2}-\d{2}$/);
    await expect(mine.getByTestId('device-revoked')).toBeHidden();
});

test('slice 14 devices: the palette opens the Devices page', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('ControlOrMeta+k');
    await page.getByRole('combobox', { name: 'Search pages and blocks' }).fill('devices');
    await page.getByRole('option').filter({ hasText: 'Devices' }).first().click();
    await expect(page.getByTestId('devices-screen')).toBeVisible();
});

test('slice 14 devices: a paired device is listed, and a rename syncs to the peer', async ({ page, browser }) => {
    const other = await pairedNodes(page, browser);

    await page.goto('/#/devices');
    await expect(page.getByTestId('device-row')).toHaveCount(2, { timeout: 60_000 });
    await expect(row(page, 'Second').getByTestId('device-last-synced')).not.toBeEmpty();
    await expect(row(page, 'Test device').getByTestId('device-this')).toBeVisible();

    await other.goto('/#/devices');
    await expect(other.getByTestId('device-row')).toHaveCount(2);
    await expect(row(other, 'Second').getByTestId('device-this')).toBeVisible();

    await row(page, 'Second').getByTestId('device-rename').click();
    await page.getByTestId('device-name-input').fill('Pocket phone');
    await page.getByTestId('device-rename-save').click();
    await expect(row(page, 'Pocket phone')).toHaveCount(1);

    await expect(row(other, 'Pocket phone')).toHaveCount(1, { timeout: 60_000 });
    await expect(row(other, 'Pocket phone').getByTestId('device-this')).toBeVisible();
});
