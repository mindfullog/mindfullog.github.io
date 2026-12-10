import { test, expect, setUpVault } from './fixtures.js';

const OFFLINE = ['ws://localhost:1'];

test.setTimeout(120_000);

const setRelays = (page, relays) => page.evaluate(async relays => (await import('/src/store.js')).setMeta('relays', relays), relays);

test('slice 13 synced: a fresh node shows "Not synced yet"', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('synced-indicator')).toHaveText('Not synced yet');
});

test('slice 13 synced: after syncing, the indicator names the peer', async ({ page, browser }) => {
    await page.goto('/');
    await setRelays(page, OFFLINE);
    const account = await page.evaluate(async () => {
        const { accountKey, epoch } = await (await import('/src/account.js')).getAccount();
        return { accountKey: [...accountKey], epoch };
    });
    const other = await (await browser.newContext()).newPage();
    other.autoAccount = false;
    await other.goto('/');
    await setUpVault(other);
    await other.evaluate(async account => (await import('/src/account.js')).joinAccount({ ...account, accountKey: Uint8Array.from(account.accountKey) }, 'Second'), account);
    await setRelays(other, OFFLINE);

    await expect(page.getByTestId('synced-indicator')).toHaveText('Not synced yet');
    for (const node of [page, other]) {
        await setRelays(node, [process.env.RELAY_URL]);
        await node.reload();
    }
    await expect(page.getByTestId('synced-indicator')).toHaveText(/^Synced with Second /, { timeout: 60_000 });
});
