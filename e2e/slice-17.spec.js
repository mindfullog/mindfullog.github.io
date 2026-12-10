import { test, expect } from './fixtures.js';
import { texts, depths, loadControlled } from './helpers.js';

const toolbar = page => page.getByTestId('phone-toolbar');
const tap = (page, name) => toolbar(page).getByRole('button', { name, exact: true }).click();

test('slice 17: the symbol toolbar shows only while a block is edited on a phone', async ({ page, isMobile }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    if (!isMobile) {
        await expect(toolbar(page)).toBeHidden();
        return;
    }
    await expect(toolbar(page)).toBeVisible();
    const bar = await toolbar(page).boundingBox();
    const nav = await page.locator('.app-nav').boundingBox();
    expect(bar.y + bar.height).toBeLessThanOrEqual(nav.y + 1);
    await page.locator('textarea').blur();
    await expect(toolbar(page)).toBeHidden();
});

test('slice 17 demo 2-4: capture with the toolbar, indent and outdent, works offline', async ({ page, context, isMobile }) => {
    test.skip(!isMobile, 'phone only');
    const problems = [];
    page.on('pageerror', err => problems.push(err.message));
    await loadControlled(page);
    await expect(page.locator('textarea')).toBeFocused();

    await page.keyboard.type('call bank');
    await tap(page, 'Task');
    await expect(page.locator('textarea')).toBeFocused();
    await expect(page.locator('textarea')).toHaveValue('. call bank');
    await page.keyboard.type('!');
    await expect(page.locator('textarea')).toHaveValue('. call bank!');
    await page.keyboard.press('Backspace');

    await page.keyboard.press('Enter');
    await page.keyboard.type('ask about card');
    await tap(page, 'Indent');
    expect(await depths(page)).toEqual([0, 1]);
    await expect(page.locator('textarea')).toBeFocused();
    await tap(page, 'Outdent');
    expect(await depths(page)).toEqual([0, 0]);
    await tap(page, 'Indent');

    await tap(page, 'Link');
    await expect(page.locator('textarea')).toHaveValue('. ask about card[[]]');
    await page.keyboard.press('Delete');
    await page.keyboard.press('Delete');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await tap(page, 'Command');
    await expect(page.getByTestId('completion')).toBeVisible();
    const popup = await page.getByTestId('completion').boundingBox();
    const bar = await toolbar(page).boundingBox();
    expect(popup.y + popup.height).toBeLessThanOrEqual(bar.y + 1);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Backspace');
    await expect(page.locator('textarea').last()).toHaveValue('. ask about card');

    await expect.poll(() => page.evaluate(async () => {
        const { blocksOfPage } = await import('/src/store.js');
        const { pageId, journalTitle } = await import('/src/records.js');
        return (await blocksOfPage(pageId(journalTitle(new Date())))).map(block => block.data.text).sort();
    })).toEqual(['. ask about card', '. call bank']);
    await context.setOffline(true);
    await page.reload();
    await expect.poll(() => texts(page)).toEqual(['call bank', 'ask about card']);
    await expect(page.getByTestId('block').first()).toHaveAttribute('data-sig', '.');
    expect(await depths(page)).toEqual([0, 1]);
    expect(problems).toEqual([]);
});

test('slice 17: the Done button completes a recurring task and adds its next occurrence', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phone only');
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('. every 1d water plants');
    await tap(page, 'Done');
    await expect.poll(() => page.evaluate(async () => {
        const { allRecords } = await import('/src/store.js');
        return (await allRecords()).filter(record => record.type === 'block' && !record.deleted && /water plants/.test(record.data.text)).map(record => record.data.text[0]).sort();
    })).toEqual(['.', 'x']);
});

test('slice 17: Settings offers install instructions and shows the storage state', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => { location.hash = '#/settings'; });
    await expect(page.getByTestId('install-instructions')).toBeVisible();
    await expect(page.getByTestId('storage-state')).toHaveText(/^Storage: /);
});

test('slice 17: a deferred install prompt shows the Install button', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
        const event = new Event('beforeinstallprompt', { cancelable: true });
        event.prompt = () => { window.__prompted = true; };
        event.userChoice = Promise.resolve({ outcome: 'accepted' });
        window.dispatchEvent(event);
        location.hash = '#/settings';
    });
    await page.getByTestId('install-app').click();
    expect(await page.evaluate(() => window.__prompted)).toBe(true);
    await expect(page.getByTestId('install-installed')).toBeVisible();
});

test('slice 17: when the Notification constructor is refused, the service worker shows the notification', async ({ page }) => {
    await page.addInitScript(() => {
        window.Notification = class {
            static permission = 'granted';
            static requestPermission = async () => 'granted';
            constructor() { throw new TypeError('Illegal constructor'); }
        };
    });
    await loadControlled(page);
    const shown = await page.evaluate(async () => {
        const { setMeta } = await import('/src/store.js');
        await setMeta('notifications', { enabled: true, lead: 10 });
        const registration = await navigator.serviceWorker.getRegistration();
        const seen = [];
        registration.showNotification = async (title, options) => { seen.push({ title, ...options }); };
        const { notify } = await import('/src/notify.js');
        return { ok: await notify({ title: 'Focus done', body: 'Take a break', tag: 't' }), seen };
    });
    expect(shown).toEqual({ ok: true, seen: [{ title: 'Focus done', body: 'Take a break', tag: 't' }] });
});
