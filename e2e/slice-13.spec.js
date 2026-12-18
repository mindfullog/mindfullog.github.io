import { test, expect } from './fixtures.js';
import { readFile } from 'node:fs/promises';
import { texts, addDevice, newNode, pair } from './helpers.js';

const OFFLINE = ['ws://localhost:1'];
const NAME = 'demo page';
const FAILED = 'Pairing failed: start again';
const NO_DEVICE = 'No device found with this code. Check it and try again.';

test.setTimeout(300_000);

const setRelays = (page, relays) => page.evaluate(async relays => (await import('/src/store.js')).setMeta('relays', relays), relays);

async function setConnected(connected, ...pages) {
    for (const page of pages) {
        await setRelays(page, connected ? [process.env.RELAY_URL] : OFFLINE);
        await page.reload();
    }
}

const addBlock = (page, id, text) => page.evaluate(async ({ id, text, name }) => {
    const { putRecords, getRecord } = await import('/src/store.js');
    const { newBlock, newPage, pageId } = await import('/src/records.js');
    const { getClock } = await import('/src/session.js');
    const clock = await getClock();
    const records = [newBlock({ id, pageId: pageId(name), parentId: null, order: 'n' + id, text, createdAt: new Date().toISOString() }, clock.tick())];
    if (!await getRecord(pageId(name))) records.push(newPage({ title: name, kind: 'named', createdAt: new Date().toISOString() }, clock.tick()));
    await putRecords(records);
}, { id, text, name: NAME });

const editBlock = (page, id, text) => page.evaluate(async ({ id, text }) => {
    const { putRecord, getRecord } = await import('/src/store.js');
    const { getClock } = await import('/src/session.js');
    const clock = await getClock();
    const mine = await getRecord(id);
    await putRecord({ ...mine, hlc: clock.tick(), base: mine.hlc, data: { ...mine.data, text } });
}, { id, text });

const blocksOf = page => page.evaluate(async name => {
    const { allRecords } = await import('/src/store.js');
    const { pageId } = await import('/src/records.js');
    return (await allRecords('block')).filter(block => block.data.pageId === pageId(name)).map(({ id, hlc, data }) => ({ id, hlc, text: data.text, conflictOf: data.conflictOf })).sort((a, b) => a.id.localeCompare(b.id));
}, NAME);

const blockTexts = async page => (await blocksOf(page)).map(block => block.text).sort();
const deviceNames = page => page.evaluate(async () => (await (await import('/src/store.js')).allRecords('device')).map(record => record.data.name).sort());
const accountKey = page => page.evaluate(async () => [...(await (await import('/src/account.js')).getAccount()).accountKey]);
const inRoom = page => page.evaluate(() => document.documentElement.dataset.syncRoom === 'joined').catch(() => false);
const roomCount = async pages => (await Promise.all(pages.map(inRoom))).filter(Boolean).length;

test('slice 13 demo: pair, sync, offline conflict, bad codes, two tabs, separate import', async ({ page: a, browser }) => {
    // 1. A has an account and pages; B pairs with A's code and gets them.
    await a.goto('/');
    await addBlock(a, 'shared', 'original');
    await addBlock(a, 'a-only', 'a original');
    await addBlock(a, 'b-only', 'b original');
    const code = await addDevice(a);
    const b = await newNode(browser);
    await pair(b, code);
    await expect(b.getByTestId('account-screen')).toHaveCount(0, { timeout: 60_000 });
    await expect(a.getByTestId('pairing-done')).toBeVisible({ timeout: 60_000 });
    await expect.poll(() => blockTexts(b), { timeout: 60_000 }).toEqual(['a original', 'b original', 'original']);
    await expect.poll(() => deviceNames(a)).toEqual(['Second', 'Test device']);
    await expect.poll(() => deviceNames(b)).toEqual(['Second', 'Test device']);
    expect(await accountKey(b)).toEqual(await accountKey(a));

    // A used code cannot pair a third node.
    const late = await newNode(browser, { ttl: true });
    await pair(late, code);
    await expect(late.getByTestId('account-error')).toHaveText(FAILED, { timeout: 30_000 });
    await late.context().close();
    expect(await deviceNames(a)).toEqual(['Second', 'Test device']);

    // 2. Typing on A reaches B once focus leaves the block.
    await a.goto('/');
    await expect(a.getByTestId('day').first()).toBeVisible();
    await a.getByTestId('day').first().locator('textarea').last().click();
    await a.keyboard.type('typed on A');
    await a.getByTestId('day').first().locator('textarea').last().blur();
    await expect.poll(async () => (await texts(b)).includes('typed on A'), { timeout: 15_000 }).toBe(true);

    // 3. Both offline: different blocks edited on each, the same block on both. Back online they converge on one conflict block.
    await setConnected(false, a, b);
    await editBlock(a, 'a-only', 'edited on A');
    await editBlock(b, 'b-only', 'edited on B');
    await editBlock(a, 'shared', 'shared by A');
    await editBlock(b, 'shared', 'shared by B');
    await setConnected(true, a, b);
    const expected = ['edited on A', 'edited on B', 'shared by A', 'shared by B'].sort();
    for (const node of [a, b]) await expect.poll(() => blockTexts(node), { timeout: 60_000 }).toEqual(expected);
    await expect.poll(async () => JSON.stringify(await blocksOf(a)) === JSON.stringify(await blocksOf(b)), { timeout: 30_000 }).toBe(true);
    const blocks = await blocksOf(a);
    expect(blocks.filter(block => block.conflictOf === 'shared')).toHaveLength(1);
    expect(blocks.filter(block => block.conflictOf)).toHaveLength(1);
    expect(blocks.find(block => block.id === 'a-only').text).toBe('edited on A');
    expect(blocks.find(block => block.id === 'b-only').text).toBe('edited on B');

    // 4. A wrong code fails N. The right code on A then dies at expiry (E cannot see a wrong-room attempt), and an expired code fails.
    await a.evaluate(() => { window.__pairingTtlMs = 4000; });
    const fresh = await addDevice(a);
    const wrong = await newNode(browser, { ttl: true, peerMs: 2000 });
    await pair(wrong, fresh.slice(0, -1) + (fresh.endsWith('0') ? '1' : '0'));
    await expect(wrong.getByTestId('account-error')).toHaveText(NO_DEVICE, { timeout: 30_000 });
    await expect(a.getByTestId('pairing-error')).toHaveText(FAILED, { timeout: 30_000 });
    await expect(a.getByTestId('pairing-code')).toHaveCount(0);
    await pair(wrong, fresh);
    await expect(wrong.getByTestId('account-error')).toHaveText(NO_DEVICE, { timeout: 30_000 });
    await expect(wrong.getByTestId('account-screen')).toBeVisible();
    expect(await deviceNames(a)).toEqual(['Second', 'Test device']);
    await wrong.context().close();

    // 5. Two tabs on A: one joins the room, and an edit in the other still reaches B.
    await a.goto('/');
    await a.reload();
    const tab2 = await a.context().newPage();
    await tab2.goto('/');
    await expect.poll(() => roomCount([a, tab2]), { timeout: 30_000 }).toBe(1);
    await a.waitForTimeout(1000);
    expect(await roomCount([a, tab2])).toBe(1);
    const follower = await inRoom(a) ? tab2 : a;
    await addBlock(follower, 'from-follower', 'typed in follower tab');
    await expect.poll(() => blockTexts(b), { timeout: 30_000 }).toContain('typed in follower tab');
    await tab2.close();

    // 6. A third profile imports A's export: a new, separate account.
    await a.goto('/#/settings');
    const [download] = await Promise.all([a.waitForEvent('download'), a.getByTestId('export').click()]);
    const zip = await readFile(await download.path());
    const c = await newNode(browser);
    await c.getByTestId('device-name').fill('Third');
    await Promise.all([c.waitForEvent('load'), c.getByTestId('import-export').setInputFiles({ name: 'export.zip', mimeType: 'application/zip', buffer: zip })]);
    await expect(c.getByTestId('account-screen')).toHaveCount(0, { timeout: 30_000 });
    await expect.poll(() => blockTexts(c)).toContain('typed in follower tab');
    expect(await accountKey(c)).not.toEqual(await accountKey(a));
    expect(await deviceNames(c)).toEqual(['Third']);

    await addBlock(a, 'after-import-a', 'only on the paired pair');
    await addBlock(c, 'after-import-c', 'only on the import');
    await expect.poll(() => blockTexts(b), { timeout: 30_000 }).toContain('only on the paired pair');
    await c.waitForTimeout(5000);
    expect(await blockTexts(c)).not.toContain('only on the paired pair');
    expect(await blockTexts(a)).not.toContain('only on the import');
    expect(await blockTexts(b)).not.toContain('only on the import');
});
