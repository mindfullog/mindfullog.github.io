import { test, expect } from './fixtures.js';
import { addDevice, newNode, pair, peerGone } from './helpers.js';

test.setTimeout(240_000);

const OFFLINE = ['ws://localhost:1'];

const blockTexts = page => page.evaluate(async () => (await (await import('/src/store.js')).allRecords('block')).map(block => block.data.text).sort());
const deviceId = page => page.evaluate(async () => (await import('/src/store.js')).getDeviceId());
const epoch = page => page.evaluate(async () => (await (await import('/src/account.js')).getAccount()).epoch);
const setRelays = (page, relays) => page.evaluate(async relays => (await import('/src/store.js')).setMeta('relays', relays), relays);

const addBlock = (page, id, text) => page.evaluate(async ({ id, text }) => {
    const { putRecords, getRecord } = await import('/src/store.js');
    const { newBlock, newPage, pageId } = await import('/src/records.js');
    const { getClock } = await import('/src/session.js');
    const clock = await getClock();
    const records = [newBlock({ id, pageId: pageId('old'), parentId: null, order: 'n' + id, text, createdAt: new Date().toISOString() }, clock.tick())];
    if (!await getRecord(pageId('old'))) records.push(newPage({ title: 'old', kind: 'named', createdAt: new Date().toISOString() }, clock.tick()));
    await putRecords(records);
}, { id, text });

test('slice 14 old room: a node left behind is told to pair again, keeps its data, and its offline edits merge', async ({ page, browser }) => {
    const code = await addDevice(page);
    const left = await newNode(browser);
    await pair(left, code);
    await expect(left.getByTestId('account-screen')).toHaveCount(0, { timeout: 60_000 });
    await page.goto('/#/devices');
    await expect.poll(() => left.evaluate(async () => (await (await import('/src/store.js')).allRecords('device')).length), { timeout: 60_000 }).toBe(2);
    const leftId = await deviceId(left);

    await setRelays(left, OFFLINE);
    await left.reload();
    await addBlock(left, 'offline-edit', 'written offline on the left-behind node');
    await peerGone(page, left);

    await page.getByTestId('rotate-key').click();
    await expect(page.getByTestId('rotate-missed')).toContainText('Second', { timeout: 30_000 });
    expect(await epoch(page)).toBe(1);

    await setRelays(left, [process.env.RELAY_URL]);
    await left.reload();
    await expect(left.getByTestId('rotated-notice')).toContainText("This account's key was rotated. Pair again to continue.", { timeout: 60_000 });
    expect(await blockTexts(left)).toContain('written offline on the left-behind node');
    expect(await epoch(left)).toBe(0);

    await left.reload();
    await expect(left.getByTestId('rotated-notice')).toBeVisible();

    const again = await addDevice(page);
    await left.getByTestId('repair-code').fill(again);
    await left.getByTestId('repair-pair').click();
    await expect(left.getByTestId('rotated-notice')).toBeHidden({ timeout: 60_000 });
    await expect.poll(() => epoch(left), { timeout: 30_000 }).toBe(1);
    expect(await deviceId(left)).toBe(leftId);

    await expect.poll(() => blockTexts(page), { timeout: 60_000 }).toContain('written offline on the left-behind node');
    await addBlock(page, 'from-a', 'written on A after pairing again');
    await expect.poll(() => blockTexts(left), { timeout: 60_000 }).toContain('written on A after pairing again');
});
