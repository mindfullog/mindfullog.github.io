import { test, expect } from './fixtures.js';
import { addDevice, newNode, pair } from './helpers.js';

test.setTimeout(240_000);

const OFFLINE = ['ws://localhost:1'];
const REMOVED = 'This device was removed from the account.';

const row = (page, name) => page.getByTestId('device-row').filter({ has: page.getByTestId('device-name').getByText(name, { exact: true }) });
const setRelays = (page, relays) => page.evaluate(async relays => (await import('/src/store.js')).setMeta('relays', relays), relays);
const epoch = page => page.evaluate(async () => (await (await import('/src/account.js')).getAccount()).epoch);

async function pairedNodes(page, browser) {
    const code = await addDevice(page);
    const other = await newNode(browser);
    await pair(other, code);
    await expect(other.getByTestId('account-screen')).toHaveCount(0, { timeout: 60_000 });
    await page.goto('/#/devices');
    await expect(page.getByTestId('device-row')).toHaveCount(2, { timeout: 60_000 });
    await expect(page.getByTestId('device-last-synced').first()).not.toHaveText('Not synced yet', { timeout: 60_000 });
    await expect.poll(() => other.evaluate(async () => (await (await import('/src/store.js')).allRecords('device')).length), { timeout: 60_000 }).toBe(2);
    return other;
}

async function remove(page, name) {
    await row(page, name).getByTestId('device-remove').click();
    await row(page, name).getByTestId('device-remove-confirm').click();
    await expect(row(page, name).getByTestId('device-revoked')).toBeVisible({ timeout: 30_000 });
}

test('slice 14 remove: the Devices page says remote wipe is best effort', async ({ page }) => {
    await page.goto('/#/devices');
    await expect(page.getByTestId('wipe-note')).toHaveText('Remote wipe is best effort. It only works if the removed device opens Mindful Log while one of your other devices is online.');
    await expect(row(page, 'Test device').getByTestId('device-remove')).toBeHidden();
});

test('slice 14 remove: an online device is wiped and shows the removed message', async ({ page, browser }) => {
    const other = await pairedNodes(page, browser);
    await other.evaluate(() => localStorage.setItem('leftover', 'x'));

    await remove(page, 'Second');
    await expect(other.getByTestId('removed-message')).toHaveText(REMOVED, { timeout: 30_000 });
    expect(await epoch(page)).toBe(1);

    expect(await other.evaluate(async () => (await indexedDB.databases()).map(db => db.name))).not.toContain('mindfullog');
    expect(await other.evaluate(() => localStorage.length)).toBe(0);
    expect(await other.evaluate(async () => (await caches.keys()).length)).toBe(0);
    expect(await other.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
});

test('slice 14 remove: an offline device is wiped when it next opens while another node is online', async ({ page, browser }) => {
    const other = await pairedNodes(page, browser);
    await setRelays(other, OFFLINE);
    await other.reload();
    await page.waitForTimeout(2000);

    await remove(page, 'Second');
    await expect(other.getByTestId('removed-message')).toHaveCount(0);

    await setRelays(other, [process.env.RELAY_URL]);
    await other.reload();
    await expect(other.getByTestId('removed-message')).toHaveText(REMOVED, { timeout: 60_000 });
    expect(await other.evaluate(async () => (await indexedDB.databases()).map(db => db.name))).not.toContain('mindfullog');
});

test('slice 14 remove: a wipe for another device or with a bad signature is ignored', async ({ page, browser }) => {
    const other = await pairedNodes(page, browser);
    await other.evaluate(async () => {
        const { onCommand } = await import('/src/rotation.js');
        const { signCommand } = await import('/src/commands.js');
        const { getAccount } = await import('/src/account.js');
        const { allRecords, getDeviceId } = await import('/src/store.js');
        const { generateSecretKey } = await import('/vendor/nostr-tools.js');
        const account = await getAccount();
        const me = await getDeviceId();
        const peer = (await allRecords('device')).find(record => record.data.deviceId !== me).data.deviceId;
        await onCommand(signCommand(account.deviceSecret, { from: me, type: 'wipe', payload: { deviceId: peer } }));
        await onCommand(signCommand(generateSecretKey(), { from: peer, type: 'wipe', payload: { deviceId: me } }));
    });
    await other.waitForTimeout(1000);
    await expect(other.getByTestId('removed-message')).toHaveCount(0);
    expect(await other.evaluate(async () => (await (await import('/src/store.js')).allRecords('device')).length)).toBe(2);
});
