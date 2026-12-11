import { test, expect, setUpVault, booted, PASSPHRASE } from './fixtures.js';
import { today, texts } from './helpers.js';

const NEW_PASSPHRASE = 'a brand new passphrase';

// A node from before slice 12: database version 1, plaintext records, no vault.
async function seedPlaintextNode(page, title) {
    await page.goto('/src/hlc.js');
    await page.evaluate(title => new Promise((resolve, reject) => {
        const request = indexedDB.open('mindfullog', 1);
        request.onupgradeneeded = () => {
            const db = request.result;
            db.createObjectStore('records', { keyPath: 'id' }).createIndex('type', 'type');
            db.createObjectStore('meta').put('0123456789abcdef0123456789abcdef', 'deviceId');
        };
        request.onsuccess = () => {
            const db = request.result;
            const transaction = db.transaction('records', 'readwrite');
            const records = transaction.objectStore('records');
            const hlc = n => `${String(1700000000000 + n).padStart(13, '0')}-0000-seed`;
            records.put({ id: `page:${title}`, type: 'page', hlc: hlc(0), base: null, deleted: false, data: { title, kind: 'journal', createdAt: `${title}T09:00:00.000Z` } });
            records.put({ id: 'B-old', type: 'block', hlc: hlc(1), base: null, deleted: false, data: { pageId: `page:${title}`, parentId: null, order: 'b', text: 'written before the vault', createdAt: `${title}T09:00:00.000Z` } });
            transaction.oncomplete = () => { db.close(); resolve(); };
            transaction.onerror = () => reject(transaction.error);
        };
    }), title);
}

const rawRecords = page => page.evaluate(() => new Promise(resolve => {
    indexedDB.open('mindfullog').onsuccess = event => {
        const db = event.target.result;
        const request = db.transaction('records').objectStore('records').getAll();
        request.onsuccess = () => { db.close(); resolve(request.result.map(row => Object.keys(row).sort().join(','))); };
    };
}));

const vaultScreen = page => page.getByTestId('vault-screen');

async function unlock(page, passphrase) {
    await page.getByTestId('vault-passphrase').fill(passphrase);
    await page.getByTestId('vault-submit').click();
}

async function unlockAndLoad(page, passphrase) {
    await page.getByTestId('vault-passphrase').fill(passphrase);
    await Promise.all([page.waitForEvent('load'), page.getByTestId('vault-submit').click()]);
    await booted(page);
    await expect(vaultScreen(page)).toHaveCount(0);
}

test('slice 12 demo: encrypt existing data, session, log out, idle lock, change passphrase, reset node', async ({ page }) => {
    const { title } = today();

    // 1. A node with plaintext data sets a passphrase: every record becomes ciphertext and the page still shows.
    await seedPlaintextNode(page, title);
    page.autoSetUp = false;
    await page.goto('/');
    await booted(page);
    await expect(vaultScreen(page)).toBeVisible();
    await expect(page.getByTestId('journal-feed').or(page.getByTestId('day'))).toHaveCount(0);
    await page.getByTestId('vault-passphrase').fill('too short');
    await page.getByTestId('vault-confirm').fill('too short');
    await page.getByTestId('vault-submit').click();
    await expect(page.getByTestId('vault-error')).toHaveText('Use at least 12 characters');
    await setUpVault(page);
    page.autoSetUp = true;
    await expect(page.getByTestId('block').first()).toBeVisible();
    expect(await texts(page)).toEqual(['written before the vault']);
    const rows = await rawRecords(page);
    expect(rows.length).toBeGreaterThan(1);
    for (const keys of rows) expect(keys).toBe('ct,hlc,id,iv,type');

    // 2. Reload: no prompt while the session is active.
    await page.reload();
    await expect(vaultScreen(page)).toHaveCount(0);
    expect(await texts(page)).toEqual(['written before the vault']);

    // 3. Log out: the lock screen; a wrong passphrase is rejected, the right one unlocks.
    await page.goto('/#/settings');
    await Promise.all([page.waitForEvent('load'), page.getByTestId('log-out').click()]);
    await booted(page);
    await expect(vaultScreen(page)).toBeVisible();
    await expect(page.getByTestId('vault-confirm')).toHaveCount(0);
    expect(await page.evaluate(() => new Promise(resolve => {
        indexedDB.open('mindfullog').onsuccess = event => { event.target.result.transaction('session').objectStore('session').count().onsuccess = e => resolve(e.target.result); };
    }))).toBe(0);
    await unlock(page, 'not the passphrase at all');
    await expect(page.getByTestId('vault-error')).toHaveText('Wrong passphrase');
    await unlockAndLoad(page, PASSPHRASE);
    await page.goto('/#/');
    await expect(page.getByTestId('block').first()).toBeVisible();
    expect(await texts(page)).toEqual(['written before the vault']);

    // 4. With the idle timeout at 1 hour, moving the clock 2 hours ahead locks the node.
    await page.goto('/#/settings');
    await page.getByTestId('idle-timeout').selectOption({ label: '1 hour' });
    await page.clock.install();
    await page.reload();
    await expect(page.getByTestId('idle-timeout').locator('option:checked')).toHaveText('1 hour');
    await page.clock.fastForward('02:00:00');
    await expect(vaultScreen(page)).toBeVisible();
    await expect(page.getByTestId('vault-submit')).toHaveText('Unlock');
    await unlockAndLoad(page, PASSPHRASE);
    await expect(page.getByTestId('settings-screen')).toBeVisible();

    // 5. Change the passphrase; the old one no longer unlocks, the new one does.
    await page.getByTestId('current-passphrase').fill('wrong current passphrase');
    await page.getByTestId('new-passphrase').fill(NEW_PASSPHRASE);
    await page.getByTestId('new-passphrase-confirm').fill(NEW_PASSPHRASE);
    await page.getByTestId('change-passphrase').click();
    await expect(page.getByTestId('passphrase-message')).toHaveText('The current passphrase is wrong');
    await page.getByTestId('current-passphrase').fill(PASSPHRASE);
    await page.getByTestId('change-passphrase').click();
    await expect(page.getByTestId('passphrase-message')).toHaveText('Passphrase changed');
    await page.goto('/#/settings');
    await Promise.all([page.waitForEvent('load'), page.getByTestId('log-out').click()]);
    await booted(page);
    await unlock(page, PASSPHRASE);
    await expect(page.getByTestId('vault-error')).toHaveText('Wrong passphrase');
    await unlockAndLoad(page, NEW_PASSPHRASE);
    await expect(page.getByTestId('settings-screen')).toBeVisible();

    // 6. Reset node after typing "reset": the setup screen, then an empty journal.
    await expect(page.getByTestId('reset-node')).toBeDisabled();
    await page.getByTestId('reset-confirm').fill('reset');
    await Promise.all([page.waitForEvent('load'), page.getByTestId('reset-node').click()]);
    await booted(page);
    await expect(page.getByTestId('vault-confirm')).toBeVisible();
    await setUpVault(page);
    await page.goto('/');
    await expect(page.getByTestId('block')).toHaveCount(1);
    expect(await texts(page)).toEqual([]);
});

test('a forgotten passphrase: Reset node from the lock screen', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.type('secret');
    await page.goto('/#/settings');
    await Promise.all([page.waitForEvent('load'), page.getByTestId('log-out').click()]);
    await booted(page);
    await page.getByTestId('vault-forgot').click();
    await expect(page.getByTestId('reset-node')).toBeDisabled();
    await page.getByTestId('reset-confirm').fill('reset');
    await Promise.all([page.waitForEvent('load'), page.getByTestId('reset-node').click()]);
    await setUpVault(page);
    expect(await texts(page)).toEqual([]);
});
