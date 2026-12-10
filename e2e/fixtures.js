import { test as base, expect } from '@playwright/test';

export { expect };
export const PASSPHRASE = 'test passphrase 1234';

// Waits until main.js has decided what to show: the vault screen or the app.
export async function booted(page) {
    await expect.poll(() => page.evaluate(() => Boolean(window.Alpine)).catch(() => false)).toBe(true);
}

// A fresh node shows the setup screen first (slice 12); sets the test passphrase and waits for the app.
export async function setUpVault(page, passphrase = PASSPHRASE) {
    const { pathname } = new URL(page.url());
    if (pathname !== '/' && pathname !== '/index.html') return;
    await booted(page);
    if (await page.getByTestId('vault-confirm').isVisible()) {
        await page.getByTestId('vault-passphrase').fill(passphrase);
        await page.getByTestId('vault-confirm').fill(passphrase);
        await Promise.all([page.waitForEvent('load'), page.getByTestId('vault-submit').click()]);
        await booted(page);
    }
    await useTestRelay(page);
    await createAccount(page);
}

// Without a Relays setting Trystero would dial public relays: point a fresh node at the local one (set page.autoRelay = false to keep the setting empty).
async function useTestRelay(page) {
    if (page.autoRelay === false || !process.env.RELAY_URL) return;
    await page.evaluate(async url => {
        const { getMeta, setMeta } = await import('/src/store.js');
        if (!await getMeta('relays')) await setMeta('relays', [url]);
    }, process.env.RELAY_URL);
}

// A node with an open vault and no account shows the account screen (slice 13); creates one named 'Test device'.
export async function createAccount(page, name = 'Test device') {
    if (page.autoAccount === false || !await page.getByTestId('account-screen').isVisible()) return;
    await page.getByTestId('device-name').fill(name);
    await Promise.all([page.waitForEvent('load'), page.getByTestId('create-account').click()]);
    await booted(page);
}

// Every spec gets a page whose goto completes vault setup, so specs written before slice 12 run unchanged.
// Set page.autoSetUp = false to see the setup screen.
export const test = base.extend({
    page: async ({ page }, use) => {
        const goto = page.goto.bind(page);
        page.goto = async (...args) => {
            const response = await goto(...args);
            if (page.autoSetUp !== false) await setUpVault(page);
            return response;
        };
        // main.js waits for the vault before starting Alpine, which can be after the load event.
        const reload = page.reload.bind(page);
        page.reload = async (...args) => {
            const response = await reload(...args);
            const { pathname } = new URL(page.url());
            if (pathname === '/' || pathname === '/index.html') await booted(page);
            return response;
        };
        await use(page);
    },
});
