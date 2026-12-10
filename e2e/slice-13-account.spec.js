import { test, expect, booted, setUpVault } from './fixtures.js';
import { readFile } from 'node:fs/promises';
import { today, build, reload } from './helpers.js';

const accountScreen = page => page.getByTestId('account-screen');

async function atAccountScreen(page) {
    page.autoAccount = false;
    await page.goto('/');
    await setUpVault(page);
    await expect(accountScreen(page)).toBeVisible();
}

test('slice 13 demo: a fresh node creates an account, and it survives reload', async ({ page }) => {
    await atAccountScreen(page);
    await expect(page.getByTestId('journal-feed').or(page.getByTestId('day'))).toHaveCount(0);
    await expect(page.getByTestId('create-account')).toBeDisabled();
    await expect(page.getByTestId('pair-device')).toBeDisabled();
    await page.getByTestId('device-name').fill('Laptop');
    await Promise.all([page.waitForEvent('load'), page.getByTestId('create-account').click()]);
    await booted(page);
    await expect(accountScreen(page)).toHaveCount(0);
    await expect(page.getByTestId('day').first()).toBeVisible();

    await page.reload();
    await expect(accountScreen(page)).toHaveCount(0);
    await expect(page.getByTestId('day').first()).toBeVisible();

    const state = await page.evaluate(async () => {
        const { getAccount } = await import('/src/account.js');
        const { getRecord, getDeviceId, getFixed } = await import('/src/store.js');
        const account = await getAccount();
        const raw = await getFixed('account');
        const id = await getDeviceId();
        const device = await getRecord(`device:${id}`);
        const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
        return {
            epoch: account.epoch,
            keyLength: account.accountKey.length,
            secretLength: account.deviceSecret.length,
            oldKeys: account.oldKeys,
            rawKeys: Object.keys(raw).sort().join(','),
            leaked: JSON.stringify(raw).includes(hex(account.accountKey)) || localStorage.length > 0,
            device,
            id,
        };
    });
    expect(state).toMatchObject({ epoch: 0, keyLength: 32, secretLength: 32, oldKeys: [], rawKeys: 'accountKeyCt,deviceSecretCt,epoch,oldKeys', leaked: false });
    expect(state.device).toMatchObject({ id: `device:${state.id}`, type: 'device', base: null, deleted: false, data: { deviceId: state.id, name: 'Laptop', addedAt: expect.any(String) } });
    expect(state.device.data.pubkey).toMatch(/^[0-9a-f]{64}$/);
});

test('import on a node without an account creates one at epoch 0 and keeps HLC and base', async ({ page, browser }) => {
    const { title } = today();
    await page.goto('/');
    await build(page, [['carried over', 0]]);
    await reload(page);
    await page.goto('/#/settings');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export').click()]);
    const zip = await readFile(await download.path());
    const original = await page.evaluate(async () => (await (await import('/src/store.js')).allRecords()).filter(r => r.type === 'block' && !r.deleted));

    const fresh = await browser.newContext();
    const other = await fresh.newPage();
    await atAccountScreen(other);
    await other.getByTestId('device-name').fill('Second');
    await Promise.all([other.waitForEvent('load'), other.getByTestId('import-export').setInputFiles({ name: 'export.zip', mimeType: 'application/zip', buffer: zip })]);
    await booted(other);
    await expect(accountScreen(other)).toHaveCount(0);
    await expect(other.locator(`[data-testid=day][data-title="${title}"]`).getByTestId('block').first()).toContainText('carried over');
    const { epoch, restored } = await other.evaluate(async () => {
        const { getAccount } = await import('/src/account.js');
        const { allRecords } = await import('/src/store.js');
        return { epoch: (await getAccount()).epoch, restored: await allRecords('block') };
    });
    expect(epoch).toBe(0);
    for (const record of original) expect(restored.find(r => r.id === record.id)).toEqual(record);
    await fresh.close();
});

test('a bad import creates no account', async ({ page }) => {
    await atAccountScreen(page);
    await page.getByTestId('device-name').fill('Laptop');
    await page.getByTestId('import-export').setInputFiles({ name: 'export.zip', mimeType: 'application/zip', buffer: Buffer.from('not a zip') });
    await expect(page.getByTestId('import-errors')).toContainText('Not a zip file');
    expect(await page.evaluate(async () => (await import('/src/account.js')).getAccount())).toBeNull();
});

test('joinAccount stores the given key, epoch and old keys', async ({ page }) => {
    await atAccountScreen(page);
    const account = await page.evaluate(async () => {
        const { joinAccount, getAccount } = await import('/src/account.js');
        await joinAccount({ accountKey: new Uint8Array(32).fill(7), epoch: 2, oldKeys: [{ epoch: 1, key: new Uint8Array(32).fill(5) }] }, 'Joined');
        const { accountKey, epoch, oldKeys } = await getAccount();
        return { accountKey: [...accountKey], epoch, oldKeys: oldKeys.map(k => ({ epoch: k.epoch, key: [...k.key] })) };
    });
    expect(account).toEqual({ accountKey: Array(32).fill(7), epoch: 2, oldKeys: [{ epoch: 1, key: Array(32).fill(5) }] });
});

test('reset node removes the account', async ({ page }) => {
    await page.goto('/#/settings');
    await page.getByTestId('reset-confirm').fill('reset');
    await Promise.all([page.waitForEvent('load'), page.getByTestId('reset-node').click()]);
    await booted(page);
    page.autoAccount = false;
    await setUpVault(page);
    await expect(accountScreen(page)).toBeVisible();
});
