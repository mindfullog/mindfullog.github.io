import { test, expect } from '@playwright/test';
import { setUpVault } from './fixtures.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function today() {
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const shown = `${now.getDate()} ${SHORT_MONTHS[now.getMonth()]}`;
    const heading = `${shown} · ${SHORT_DAYS[now.getDay()]}`;
    const full = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return { title: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`, shown, heading, full, weekday: WEEKDAYS[now.getDay()] };
}

// The Journal ends today's page with an empty block waiting for input; texts and depths leave that one out.

export const texts = page => page.getByTestId('block').evaluateAll(blocks => {
    const text = block => block.querySelector('textarea')?.value ?? block.textContent.trim();
    return (blocks.length > 0 && text(blocks.at(-1)) === '' ? blocks.slice(0, -1) : blocks).map(text);
});

export const depths = page => page.getByTestId('block').evaluateAll(blocks => {
    const text = block => block.querySelector('textarea')?.value ?? block.textContent.trim();
    return (blocks.length > 0 && text(blocks.at(-1)) === '' ? blocks.slice(0, -1) : blocks).map(block => Number(block.dataset.depth));
});

// Playwright reloads within milliseconds of the last keystroke, and a reload cancels an IndexedDB transaction that
// has not committed yet: no code can prevent that, so wait until what is on screen is readable from IndexedDB.
// The app writes on every input, blur and pagehide; a person needs far longer than a commit takes to reach Cmd-R.
export async function reload(page) {
    await expect.poll(() => page.evaluate(async () => {
        const { blocksOfPage } = await import('/src/store.js');
        const { pageId, journalTitle } = await import('/src/records.js');
        const stored = (await blocksOfPage(pageId(journalTitle(new Date())))).map(block => block.data.text);
        const shown = [...(document.querySelector('[data-testid=day]')?.querySelectorAll('[data-testid=block]') ?? [])].map(block => block.querySelector('textarea')?.value ?? block.textContent.trim());
        const comparable = list => list.filter(text => text !== '').sort().join('\n');
        return comparable(stored) === comparable(shown);
    })).toBe(true);
    await page.reload();
}

export async function loadControlled(page) {
    await page.goto('/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
}

export const undo = page => page.keyboard.press('Control+z');
export const redo = page => page.keyboard.press('Control+Shift+z');

// Types one block per [text, tabs] entry; positive tabs indent after typing it, negative tabs outdent.
export async function build(page, lines) {
    for (const [index, [text, tabs]] of lines.entries()) {
        if (index > 0) await page.keyboard.press('Enter');
        await page.keyboard.type(text);
        for (let i = 0; i < tabs; i++) await page.keyboard.press('Tab');
        for (let i = 0; i < -tabs; i++) await page.keyboard.press('Shift+Tab');
    }
}

export const blockNamed = (page, name) => page.getByTestId('block').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) });

export const day = (page, title) => page.locator(`[data-testid=day][data-title="${title}"]`);

// Drags a block by its handle to a point inside the target block. Touch on a hasTouch project (CDP touch events
// become pointerType "touch"), the mouse otherwise. `x` is an offset from the target's left edge, `y` a fraction of its height.
export async function drag(page, handle, target, { x = 0, y = 0.75 } = {}) {
    const from = await handle.boundingBox();
    const box = await target.boundingBox();
    const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
    const end = { x: box.x + x, y: box.y + box.height * y };
    const steps = 6;
    const at = step => ({ x: start.x + ((end.x - start.x) * step) / steps, y: start.y + ((end.y - start.y) * step) / steps });
    if (test.info().project.use.hasTouch) {
        const cdp = await page.context().newCDPSession(page);
        const touch = (type, point) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] });
        await touch('touchStart', start);
        for (let step = 1; step <= steps; step++) await touch('touchMove', at(step));
        await touch('touchEnd');
        return;
    }
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    for (let step = 1; step <= steps; step++) await page.mouse.move(at(step).x, at(step).y);
    await page.mouse.up();
}

export const textStart = async row => (await row.locator('.block-text').boundingBox()).x - (await row.boundingBox()).x;

// Plays one day's top-level blocks straight into IndexedDB, the way an earlier session would have left them.
export async function seedDay(page, title, texts, hlcBase) {
    await page.evaluate(async ([title, texts, hlcBase]) => {
        const ORDERS = 'bcdefghijklmnopqrstuvwxyz';
        const { putRecord } = await import('/src/store.js');
        const hlc = n => `${String(hlcBase + n).padStart(13, '0')}-0000-seed`;
        await putRecord({ id: `page:${title}`, type: 'page', hlc: hlc(0), base: null, deleted: false, data: { title, kind: 'journal', createdAt: `${title}T09:00:00.000Z` } });
        for (const [i, text] of texts.entries()) {
            await putRecord({ id: `B${title}-${i}`, type: 'block', hlc: hlc(i + 1), base: null, deleted: false, data: { pageId: `page:${title}`, parentId: null, order: ORDERS[Math.floor(i / 25)] + ORDERS[i % 25], text, createdAt: `${title}T09:00:00.000Z` } });
        }
    }, [title, texts, hlcBase]);
}

export const storedTexts = (page, title) => page.evaluate(async title => {
    const { blocksOfPage } = await import('/src/store.js');
    return (await blocksOfPage(`page:${title}`)).map(block => block.data.text).sort();
}, title);

// Days before today start collapsed; opens the day `title` once it is on screen.
export async function expandDay(page, title) {
    const toggle = day(page, title).getByTestId('day-fold');
    await expect(toggle).toBeVisible();
    await expect(async () => {
        if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.dispatchEvent('click');
        await expect(toggle).toHaveAttribute('aria-expanded', 'true', { timeout: 500 });
    }).toPass();
}

// Pairing: addDevice runs Settings > Add device on `page` and returns the code; newNode is a fresh context at the account screen; pair fills it in.
export const shorten = (page, ms = 4000) => page.addInitScript(ms => { window.__pairingTtlMs = ms; }, ms);

export async function addDevice(page) {
    await page.goto('/#/settings');
    await page.getByTestId('add-device').click();
    await expect(page.getByTestId('pairing-code')).toHaveText(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/);
    await expect(page.getByTestId('pairing-countdown')).toHaveText(/^[0-5]:\d\d$/);
    return page.getByTestId('pairing-code').innerText();
}

export async function newNode(browser, { badMac = false, ttl = false, peerMs = 0 } = {}) {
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

export async function pair(page, code, name = 'Second') {
    await page.getByTestId('device-name').fill(name);
    await page.getByTestId('pairing-code-input').fill(code);
    await page.getByTestId('pair-device').click();
}

// Waits until `page` has no verified sync connection to the node `other` any more.
export async function peerGone(page, other) {
    const deviceId = await other.evaluate(async () => (await import('/src/store.js')).getDeviceId());
    await expect.poll(() => page.evaluate(async () => (await import('/src/sync.js')).connectedDeviceIds()), { timeout: 60_000 }).not.toContain(deviceId);
}

// The local test relay, or the default public relays when the tests run against the deployed site.
export const ONLINE = process.env.RELAY_URL ? [process.env.RELAY_URL] : [];
