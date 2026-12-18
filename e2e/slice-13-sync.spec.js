import { test, expect, setUpVault } from './fixtures.js';
import { texts } from './helpers.js';

const OFFLINE = ['ws://localhost:1'];
const NAME = 'sync demo';

test.setTimeout(120_000);

const setRelays = (page, relays) => page.evaluate(async relays => (await import('/src/store.js')).setMeta('relays', relays), relays);

// Pairing (issue 07) is not built: B joins A's account directly. Both nodes start with an unreachable relay, so each
// edits alone until goOnline.
async function twoNodes(browser, page) {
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
    return other;
}

async function goOnline(...pages) {
    for (const page of pages) {
        await setRelays(page, [process.env.RELAY_URL]);
        await page.reload();
    }
}

async function goOffline(...pages) {
    for (const page of pages) {
        await setRelays(page, OFFLINE);
        await page.reload();
    }
}

const addBlock = (page, id, text) => page.evaluate(async ({ id, text, name }) => {
    const { putRecords, getRecord } = await import('/src/store.js');
    const { newBlock, newPage, pageId } = await import('/src/records.js');
    const { getClock } = await import('/src/session.js');
    const clock = await getClock();
    const records = [newBlock({ id, pageId: pageId(name), parentId: null, order: 'n', text, createdAt: new Date().toISOString() }, clock.tick())];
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

test('slice 13 sync: nodes with the same account converge in both directions after joining', async ({ page, browser }) => {
    const other = await twoNodes(browser, page);
    await addBlock(page, 'block-a', 'written on A');
    await addBlock(other, 'block-b', 'written on B');
    await goOnline(page, other);
    for (const node of [page, other]) {
        await expect.poll(async () => (await blocksOf(node)).map(block => block.text).sort(), { timeout: 60_000 }).toEqual(['written on A', 'written on B']);
    }
    await expect.poll(() => other.evaluate(async name => (await (await import('/src/store.js')).getRecord((await import('/src/records.js')).pageId(name)))?.type, NAME)).toBe('page');
});

test('slice 13 sync: an edit on one node appears on the other once focus leaves the block', async ({ page, browser }) => {
    const other = await twoNodes(browser, page);
    await goOnline(page, other);
    // A peer sees us only once both have joined the room: wait until a write reaches the other side.
    await addBlock(page, 'warm-up', 'warm up');
    await expect.poll(async () => (await blocksOf(other)).length, { timeout: 60_000 }).toBe(1);

    const textarea = page.getByTestId('day').first().locator('textarea').last();
    await textarea.click();
    await page.keyboard.type('typed on A');
    // Typing is not synced live: the edit is sent when focus leaves the block.
    await page.waitForTimeout(2_000);
    expect(await texts(other)).not.toContain('typed on A');
    await textarea.blur();
    await expect.poll(async () => (await texts(other)).includes('typed on A'), { timeout: 15_000 }).toBe(true);
    expect((await texts(other)).filter(text => text === 'typed on A')).toHaveLength(1);
});

test('slice 13 sync: concurrent edits of one block give the same conflict block on both nodes', async ({ page, browser }) => {
    const other = await twoNodes(browser, page);
    await addBlock(page, 'shared', 'original');
    await goOnline(page, other);
    await expect.poll(async () => (await blocksOf(other)).length, { timeout: 60_000 }).toBe(1);
    await goOffline(page, other);

    await editBlock(page, 'shared', 'edited on A');
    await editBlock(other, 'shared', 'edited on B');
    await goOnline(page, other);

    for (const node of [page, other]) {
        await expect.poll(async () => (await blocksOf(node)).length, { timeout: 60_000 }).toBe(2);
    }
    await expect.poll(async () => JSON.stringify(await blocksOf(page)) === JSON.stringify(await blocksOf(other)), { timeout: 30_000 }).toBe(true);
    const blocks = await blocksOf(page);
    expect(blocks.map(block => block.text).sort()).toEqual(['edited on A', 'edited on B']);
    expect(blocks.filter(block => block.conflictOf === 'shared')).toHaveLength(1);
});
