import { test, expect } from './fixtures.js';
import { addDevice, newNode, pair } from './helpers.js';

test.setTimeout(420_000);

const OFFLINE = ['ws://localhost:1'];
const REMOVED = 'This device was removed from the account.';
const ROTATED = "This account's key was rotated. Pair again to continue.";

const row = (page, name) => page.getByTestId('device-row').filter({ has: page.getByTestId('device-name').getByText(name, { exact: true }) });
const setRelays = (page, relays) => page.evaluate(async relays => (await import('/src/store.js')).setMeta('relays', relays), relays);
const epoch = page => page.evaluate(async () => (await (await import('/src/account.js')).getAccount()).epoch);
const deviceId = page => page.evaluate(async () => (await import('/src/store.js')).getDeviceId());
const blockTexts = page => page.evaluate(async () => (await (await import('/src/store.js')).allRecords('block')).map(block => block.data.text).sort());

const addBlock = (page, id, text) => page.evaluate(async ({ id, text }) => {
    const { putRecords, getRecord } = await import('/src/store.js');
    const { newBlock, newPage, pageId } = await import('/src/records.js');
    const { getClock } = await import('/src/session.js');
    const clock = await getClock();
    const records = [newBlock({ id, pageId: pageId('demo'), parentId: null, order: 'n' + id, text, createdAt: new Date().toISOString() }, clock.tick())];
    if (!await getRecord(pageId('demo'))) records.push(newPage({ title: 'demo', kind: 'named', createdAt: new Date().toISOString() }, clock.tick()));
    await putRecords(records);
}, { id, text });

async function join(a, browser, name) {
    const code = await addDevice(a);
    const node = await newNode(browser);
    await pair(node, code, name);
    await expect(node.getByTestId('account-screen')).toHaveCount(0, { timeout: 60_000 });
    return node;
}

async function remove(a, name) {
    await a.goto('/#/devices');
    await row(a, name).getByTestId('device-remove').click();
    await row(a, name).getByTestId('device-remove-confirm').click();
    await expect(row(a, name).getByTestId('device-revoked')).toBeVisible({ timeout: 30_000 });
}

test('slice 14 demo: remove an online device, strand and re-pair another, remove an offline one', async ({ page: a, browser }) => {
    // 1. A, B and C are paired; C goes offline.
    const b = await join(a, browser, 'B');
    const c = await join(a, browser, 'C');
    await a.goto('/#/devices');
    await expect(a.getByTestId('device-row')).toHaveCount(3, { timeout: 60_000 });
    for (const node of [b, c]) await expect.poll(() => node.evaluate(async () => (await (await import('/src/store.js')).allRecords('device')).length), { timeout: 60_000 }).toBe(3);
    await expect(a.getByTestId('device-last-synced').nth(0)).not.toHaveText('Not synced yet', { timeout: 60_000 });
    await expect(a.getByTestId('device-last-synced').nth(1)).not.toHaveText('Not synced yet', { timeout: 60_000 });
    const cId = await deviceId(c);
    await setRelays(c, OFFLINE);
    await c.reload();
    await addBlock(c, 'c-offline', 'written offline on C');
    await a.waitForTimeout(2000);

    // 2. A removes B while B is online: B is wiped.
    await remove(a, 'B');
    await expect(b.getByTestId('removed-message')).toHaveText(REMOVED, { timeout: 30_000 });

    // 3. A is in the new room. C comes back, is told to pair again, keeps its data, and its edit merges.
    expect(await epoch(a)).toBe(1);
    await setRelays(c, [process.env.RELAY_URL]);
    await c.reload();
    await expect(c.getByTestId('rotated-notice')).toContainText(ROTATED, { timeout: 60_000 });
    expect(await blockTexts(c)).toContain('written offline on C');
    expect(await epoch(c)).toBe(0);

    const code = await addDevice(a);
    await c.getByTestId('repair-code').fill(code);
    await c.getByTestId('repair-pair').click();
    await expect(c.getByTestId('rotated-notice')).toBeHidden({ timeout: 60_000 });
    expect(await deviceId(c)).toBe(cId);
    await expect.poll(() => epoch(c), { timeout: 30_000 }).toBe(1);
    await expect.poll(() => blockTexts(a), { timeout: 60_000 }).toContain('written offline on C');

    // 4. A removes C while C is offline: C is wiped the next time it opens while A is online.
    await expect.poll(() => c.evaluate(async () => (await (await import('/src/store.js')).allRecords('device')).length), { timeout: 60_000 }).toBe(3);
    await setRelays(c, OFFLINE);
    await c.reload();
    await a.waitForTimeout(2000);
    await remove(a, 'C');
    await expect(c.getByTestId('removed-message')).toHaveCount(0);
    await setRelays(c, [process.env.RELAY_URL]);
    await c.reload();
    await expect(c.getByTestId('removed-message')).toHaveText(REMOVED, { timeout: 60_000 });
});
