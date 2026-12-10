import { test, expect, setUpVault } from './fixtures.js';

test.setTimeout(120_000);

const FAILED = 'Pairing failed: start again';
const NO_DEVICE = 'No device found with this code. Check it and try again.';

const addBlock = page => page.evaluate(async () => {
    const { putRecords } = await import('/src/store.js');
    const { newBlock, newPage, pageId } = await import('/src/records.js');
    const { getClock } = await import('/src/session.js');
    const clock = await getClock();
    const now = new Date().toISOString();
    await putRecords([
        newPage({ title: 'Paired page', kind: 'named', createdAt: now }, clock.tick()),
        newBlock({ id: 'pair-block', pageId: pageId('Paired page'), parentId: null, order: 'n', text: 'from the first device', createdAt: now }, clock.tick()),
    ]);
});

const blockTexts = page => page.evaluate(async () => (await (await import('/src/store.js')).allRecords('block')).map(block => block.data.text));

const deviceNames = page => page.evaluate(async () => (await (await import('/src/store.js')).allRecords('device')).map(record => record.data.name).sort());

const shorten = (page, ms = 4000) => page.addInitScript(ms => { window.__pairingTtlMs = ms; }, ms);

async function addDevice(page) {
    await page.goto('/#/settings');
    await page.getByTestId('add-device').click();
    await expect(page.getByTestId('pairing-code')).toHaveText(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/);
    await expect(page.getByTestId('pairing-countdown')).toHaveText(/^[0-5]:\d\d$/);
    return page.getByTestId('pairing-code').innerText();
}

async function newNode(browser, { badMac = false, ttl = false, peerMs = 0 } = {}) {
    const page = await (await browser.newContext()).newPage();
    page.autoAccount = false;
    if (ttl) await shorten(page);
    if (peerMs) await page.addInitScript(ms => { window.__pairingPeerMs = ms; }, peerMs);
    if (badMac) await page.addInitScript(() => { window.__pairingBadMac = true; });
    await page.goto('/');
    await setUpVault(page);
    await expect(page.getByTestId('account-screen')).toBeVisible();
    return page;
}

async function pair(page, code, name = 'Second') {
    await page.getByTestId('device-name').fill(name);
    await page.getByTestId('pairing-code-input').fill(code);
    await page.getByTestId('pair-device').click();
}

test('slice 13 pairing: the right code gives the new node the account and the pages', async ({ page, browser }) => {
    await page.goto('/');
    await addBlock(page);
    const code = await addDevice(page);
    const other = await newNode(browser);
    await pair(other, code.toLowerCase().replaceAll('-', ' '));

    await expect(other.getByTestId('account-screen')).toHaveCount(0, { timeout: 60_000 });
    await expect.poll(() => blockTexts(other), { timeout: 60_000 }).toContain('from the first device');
    await expect(page.getByTestId('pairing-done')).toBeVisible();
    await expect(page.getByTestId('pairing-code')).toHaveCount(0);
    await expect.poll(() => deviceNames(page)).toEqual(['Second', 'Test device']);
    await expect.poll(() => deviceNames(other)).toEqual(['Second', 'Test device']);
    const accountKeys = await Promise.all([page, other].map(node => node.evaluate(async () => [...(await (await import('/src/account.js')).getAccount()).accountKey])));
    expect(accountKeys[1]).toEqual(accountKeys[0]);

    await page.getByTestId('add-device').click();
    const used = await page.getByTestId('pairing-code').innerText();
    expect(used).not.toBe(code);
});

test('slice 13 pairing: a wrong code fails the new node, and the code on the first node expires', async ({ page, browser }) => {
    await shorten(page);
    const code = await addDevice(page);
    const other = await newNode(browser, { ttl: true, peerMs: 2000 });
    await pair(other, code.slice(0, -1) + (code.endsWith('0') ? '1' : '0'));

    await expect(other.getByTestId('account-error')).toHaveText(NO_DEVICE, { timeout: 30_000 });
    await expect(page.getByTestId('pairing-error')).toHaveText(FAILED, { timeout: 30_000 });
    await expect(page.getByTestId('pairing-code')).toHaveCount(0);

    await pair(other, code);
    await expect(other.getByTestId('account-error')).toHaveText(NO_DEVICE, { timeout: 30_000 });
    expect(await deviceNames(page)).toEqual(['Test device']);
});

test('slice 13 pairing: an expired code fails the new node', async ({ page, browser }) => {
    await shorten(page);
    const code = await addDevice(page);
    await expect(page.getByTestId('pairing-error')).toHaveText(FAILED, { timeout: 30_000 });
    await expect(page.getByTestId('pairing-code')).toHaveCount(0);

    const other = await newNode(browser, { ttl: true });
    await pair(other, code);
    await expect(other.getByTestId('account-error')).toHaveText(FAILED, { timeout: 30_000 });
    await expect(other.getByTestId('account-screen')).toBeVisible();
});

test('slice 13 pairing: a MAC that does not verify fails both nodes and kills the code', async ({ page, browser }) => {
    await shorten(page);
    const code = await addDevice(page);
    const bad = await newNode(browser, { badMac: true, ttl: true });
    await pair(bad, code);
    await expect(page.getByTestId('pairing-error')).toHaveText(FAILED, { timeout: 30_000 });
    await expect(bad.getByTestId('account-error')).toHaveText(FAILED, { timeout: 30_000 });

    const good = await newNode(browser, { ttl: true });
    await pair(good, code);
    await expect(good.getByTestId('account-error')).toHaveText(FAILED, { timeout: 30_000 });
    expect(await deviceNames(page)).toEqual(['Test device']);
});
