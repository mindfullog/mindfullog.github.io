import { test, expect, setUpVault } from './fixtures.js';
import { texts, today } from './helpers.js';

test.setTimeout(120_000);

const inRoom = page => page.evaluate(() => document.documentElement.dataset.syncRoom === 'joined').catch(() => false);
const roomCount = async pages => (await Promise.all(pages.map(inRoom))).filter(Boolean).length;

async function setup(browser, page) {
    await page.goto('/');
    const account = await page.evaluate(async () => {
        const { accountKey, epoch } = await (await import('/src/account.js')).getAccount();
        return { accountKey: [...accountKey], epoch };
    });
    const tab2 = await page.context().newPage();
    await tab2.goto('/');
    const other = await (await browser.newContext()).newPage();
    other.autoAccount = false;
    await other.goto('/');
    await setUpVault(other);
    await other.evaluate(async account => (await import('/src/account.js')).joinAccount({ ...account, accountKey: Uint8Array.from(account.accountKey) }, 'Second'), account);
    await other.evaluate(async url => (await import('/src/store.js')).setMeta('relays', [url]), process.env.RELAY_URL);
    await other.reload();
    return { tab2, other };
}

const addToday = (page, id, text) => page.evaluate(async ({ id, text }) => {
    const { putRecords, getRecord } = await import('/src/store.js');
    const { newBlock, newPage, pageId, journalTitle } = await import('/src/records.js');
    const { getClock } = await import('/src/session.js');
    const clock = await getClock();
    const title = journalTitle(new Date());
    const records = [newBlock({ id, pageId: pageId(title), parentId: null, order: 'n' + id, text, createdAt: new Date().toISOString() }, clock.tick())];
    if (!await getRecord(pageId(title))) records.push(newPage({ title, kind: 'journal', createdAt: new Date().toISOString() }, clock.tick()));
    await putRecords(records);
}, { id, text });

const stored = (page, id) => page.evaluate(async id => Boolean(await (await import('/src/store.js')).getRecord(id)), id);

test('slice 13 tabs: one tab leads, edits cross tabs and nodes, a closing leader hands over', async ({ page, browser }) => {
    const { tab2, other } = await setup(browser, page);
    await expect.poll(() => roomCount([page, tab2]), { timeout: 30_000 }).toBe(1);
    await page.waitForTimeout(1000);
    expect(await roomCount([page, tab2])).toBe(1);
    const leader = await inRoom(page) ? page : tab2;
    const follower = leader === page ? tab2 : page;

    // The peer sees us only once both have joined: wait until a write reaches B.
    await addToday(leader, 'warm-up', 'warm up');
    await expect.poll(() => stored(other, 'warm-up'), { timeout: 60_000 }).toBe(true);

    await addToday(follower, 'from-follower', 'typed in follower');
    await expect.poll(() => stored(other, 'from-follower'), { timeout: 30_000 }).toBe(true);
    await expect.poll(async () => (await texts(leader)).includes('typed in follower'), { timeout: 10_000 }).toBe(true);

    await addToday(other, 'from-b', 'typed on B');
    for (const tab of [leader, follower]) {
        await expect.poll(async () => (await texts(tab)).includes('typed on B'), { timeout: 30_000 }).toBe(true);
    }

    await leader.close();
    await expect.poll(() => inRoom(follower), { timeout: 30_000 }).toBe(true);
});
