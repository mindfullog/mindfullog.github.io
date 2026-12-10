import { test, expect } from './fixtures.js';
import { addDevice, newNode, pair, peerGone } from './helpers.js';

test.setTimeout(180_000);

const OFFLINE = ['ws://localhost:1'];

async function pairedNodes(page, browser) {
    const code = await addDevice(page);
    const other = await newNode(browser);
    await pair(other, code);
    await expect(other.getByTestId('account-screen')).toHaveCount(0, { timeout: 60_000 });
    await page.goto('/#/devices');
    await expect(page.getByTestId('device-row')).toHaveCount(2, { timeout: 60_000 });
    await expect(page.getByTestId('device-last-synced').first()).not.toHaveText('Not synced yet', { timeout: 60_000 });
    await expect.poll(() => other.evaluate(async () => (await (await import('/src/store.js')).allRecords('device')).length), { timeout: 60_000 }).toBe(2);
    return other;
}

const epoch = page => page.evaluate(async () => (await (await import('/src/account.js')).getAccount()).epoch);
const oldKeyCount = page => page.evaluate(async () => (await (await import('/src/account.js')).getAccount()).oldKeys.length);
const blockTexts = page => page.evaluate(async () => (await (await import('/src/store.js')).allRecords('block')).map(block => block.data.text).sort());

const addBlock = (page, id, text) => page.evaluate(async ({ id, text }) => {
    const { putRecords } = await import('/src/store.js');
    const { newBlock, newPage, pageId } = await import('/src/records.js');
    const { getClock } = await import('/src/session.js');
    const clock = await getClock();
    await putRecords([newPage({ title: 'rot', kind: 'named', createdAt: new Date().toISOString() }, clock.tick()), newBlock({ id, pageId: pageId('rot'), parentId: null, order: 'n' + id, text, createdAt: new Date().toISOString() }, clock.tick())]);
}, { id, text });

test('slice 14 rotate: both online nodes move to the new epoch and still sync', async ({ page, browser }) => {
    const other = await pairedNodes(page, browser);
    expect(await epoch(page)).toBe(0);

    await page.getByTestId('rotate-key').click();
    await expect(page.getByTestId('rotate-done')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('rotate-missed')).toHaveCount(0);

    await expect.poll(() => epoch(other), { timeout: 30_000 }).toBe(1);
    expect(await epoch(page)).toBe(1);
    expect(await oldKeyCount(page)).toBe(1);
    expect(await oldKeyCount(other)).toBe(1);

    await addBlock(page, 'after-a', 'written on A after rotation');
    await addBlock(other, 'after-b', 'written on B after rotation');
    await expect.poll(() => blockTexts(other), { timeout: 60_000 }).toContain('written on A after rotation');
    await expect.poll(() => blockTexts(page), { timeout: 60_000 }).toContain('written on B after rotation');
});

test('slice 14 rotate: bad signature, revoked signer and stale epoch are ignored', async ({ page, browser }) => {
    const other = await pairedNodes(page, browser);
    const seen = await other.evaluate(async () => {
        const { onCommand } = await import('/src/rotation.js');
        const { signCommand } = await import('/src/commands.js');
        const { getAccount } = await import('/src/account.js');
        const { allRecords, getDeviceId, putRecord } = await import('/src/store.js');
        const { generateSecretKey, getPublicKey } = await import('/vendor/nostr-tools.js');
        const account = await getAccount();
        const me = await getDeviceId();
        const peer = (await allRecords('device')).find(record => record.data.deviceId !== me).data;
        const rotate = (secret, from, epoch) => signCommand(secret, { from, type: 'rotate', payload: { epoch, accountKey: Array(32).fill(7), revoked: [] } });
        const epochNow = async () => (await getAccount()).epoch;
        const seen = [];

        await onCommand(rotate(generateSecretKey(), peer.deviceId, 5));
        seen.push(await epochNow());

        const ghostSecret = generateSecretKey();
        await putRecord({ id: 'device:ghost', type: 'device', hlc: '9999999999999-0000-ghost', base: null, deleted: false, data: { deviceId: 'ghost', name: 'Ghost', pubkey: getPublicKey(ghostSecret), addedAt: new Date().toISOString(), revokedAt: new Date().toISOString() } });
        await onCommand(rotate(ghostSecret, 'ghost', 5));
        seen.push(await epochNow());

        await onCommand(rotate(account.deviceSecret, me, 0));
        seen.push(await epochNow());
        return seen;
    });
    expect(seen).toEqual([0, 0, 0]);
});

test('slice 14 rotate: the UI names a device that did not receive the key', async ({ page, browser }) => {
    const other = await pairedNodes(page, browser);
    await other.evaluate(async relays => (await import('/src/store.js')).setMeta('relays', relays), OFFLINE);
    await other.reload();
    await peerGone(page, other);

    await page.getByTestId('rotate-key').click();
    await expect(page.getByTestId('rotate-missed')).toContainText('Second', { timeout: 30_000 });
    expect(await epoch(page)).toBe(1);
    expect(await epoch(other)).toBe(0);
});
