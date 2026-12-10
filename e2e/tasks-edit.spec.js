import { test, expect } from '@playwright/test';
import { day, seedDay, storedTexts } from './helpers.js';

const TODAY = new Date(2026, 5, 15, 10, 0);

const navLink = (page, name) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name });
const tasks = page => page.getByTestId('task');
const taskNamed = (page, text) => tasks(page).filter({ hasText: text });
const editor = page => tasks(page).locator('textarea');
const glyphOf = block => block.getByTestId('glyph').evaluate(el => getComputedStyle(el, '::before').content.slice(1, -1));

const blockData = page => page.evaluate(async () => (await (await import('/src/store.js')).allRecords('block')).map(({ id, data }) => ({ id, parentId: data.parentId, order: data.order, text: data.text })).sort((a, b) => (a.id < b.id ? -1 : 1)));

async function start(page) {
    await page.clock.install({ time: TODAY });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^15\/06\/2026/);
}

// Seeded days are only found by a Journal that opens after them, so reload on the Tasks route.
async function seedAndOpenTasks(page, title, texts) {
    await seedDay(page, title, texts, 1700000000000);
    await page.goto('/#/tasks');
    await page.reload();
}

async function open(page, name) {
    await navLink(page, name).click();
    await expect(page.getByTestId('tasks-screen')).toBeVisible({ visible: name === 'Tasks' });
}

test('editing a task on the Tasks screen edits the block on its own page, shown on the Journal without a reload and kept by a reload', async ({ page }) => {
    await start(page);
    await seedAndOpenTasks(page, '2026-06-14', ['. buy milk', 'a note']);
    await expect(tasks(page)).toHaveCount(1);

    await taskNamed(page, 'buy milk').locator('.block-view').click();
    await expect(editor(page)).toBeFocused();
    await expect(editor(page)).toHaveValue('. buy milk');
    await page.keyboard.press('End');
    await page.keyboard.type(' and eggs');
    await expect.poll(() => storedTexts(page, '2026-06-14')).toEqual(['. buy milk and eggs', 'a note']);

    await open(page, 'Journal');
    await expect(day(page, '2026-06-14').getByTestId('block').first()).toHaveText('buy milk and eggs');

    await page.reload();
    await expect(day(page, '2026-06-14').getByTestId('block').first()).toHaveText('buy milk and eggs');
    await open(page, 'Tasks');
    await expect(tasks(page)).toHaveText(/buy milk and eggs/);
});

test('Cmd-Enter completes the task on its page, and it leaves the list only after focus moves away', async ({ page }) => {
    await start(page);
    await page.keyboard.type('. call bank');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.type('. pay rent');
    await expect.poll(() => storedTexts(page, '2026-06-15')).toEqual(['. call bank', '. pay rent']);

    await open(page, 'Tasks');
    await expect(tasks(page)).toHaveCount(2);
    await taskNamed(page, 'call bank').locator('.block-view').click();
    await expect(editor(page)).toHaveValue('. call bank');
    await page.keyboard.press('Control+Enter');
    await expect(editor(page)).toHaveValue('x call bank');
    await expect.poll(() => storedTexts(page, '2026-06-15')).toEqual(['. pay rent', 'x call bank']);
    await expect(tasks(page)).toHaveCount(2);

    await page.getByRole('heading', { level: 1 }).click();
    await expect(tasks(page)).toHaveCount(1);
    await expect(tasks(page)).toHaveText(/pay rent/);

    await open(page, 'Journal');
    const done = day(page, '2026-06-15').getByTestId('block').filter({ hasText: 'call bank' });
    await expect(done).toHaveAttribute('data-sig', 'x');
    expect(await glyphOf(done)).toBe('×');
});

test('clicking another task while one is edited moves the caret there and drops a task that was completed', async ({ page }) => {
    await start(page);
    await seedAndOpenTasks(page, '2026-06-14', ['. one', '. two', '. three']);
    await expect(tasks(page)).toHaveCount(3);

    await taskNamed(page, 'one').locator('.block-view').click();
    await page.keyboard.press('Control+Enter');
    await taskNamed(page, 'three').locator('.block-view').click();
    await expect(editor(page)).toHaveValue('. three');
    await expect(tasks(page)).toHaveCount(2);
    await expect(tasks(page).first()).toHaveText(/two/);
});

test('Cmd-Z and Shift-Cmd-Z on the Tasks screen undo and redo the edit there, including a completion', async ({ page }) => {
    await start(page);
    await seedAndOpenTasks(page, '2026-06-14', ['. first', '. second']);
    await expect(tasks(page)).toHaveCount(2);

    await taskNamed(page, 'first').locator('.block-view').click();
    await page.keyboard.press('End');
    await page.keyboard.type(' edited');
    await expect(editor(page)).toHaveValue('. first edited');
    await page.keyboard.press('Control+z');
    await expect(editor(page)).toHaveValue('. first');
    await expect.poll(() => storedTexts(page, '2026-06-14')).toEqual(['. first', '. second']);
    await page.keyboard.press('Control+Shift+z');
    await expect(editor(page)).toHaveValue('. first edited');

    await page.keyboard.press('Control+Enter');
    await taskNamed(page, 'second').locator('.block-view').click();
    await expect(tasks(page)).toHaveCount(1);
    await page.keyboard.press('Control+z');
    await expect(tasks(page)).toHaveCount(2);
    await expect(editor(page)).toHaveValue('. first edited');
    await expect(editor(page)).toBeFocused();
    await expect(page.getByTestId('day')).toBeHidden();
});

test('Tab, Shift-Tab, Alt-arrows and Enter do not change the outline from the Tasks screen', async ({ page }) => {
    await start(page);
    await seedAndOpenTasks(page, '2026-06-14', ['. one', '. two', '. three']);
    await expect(tasks(page)).toHaveCount(3);
    const before = await blockData(page);

    await taskNamed(page, 'two').locator('.block-view').click();
    for (const key of ['Tab', 'Shift+Tab', 'Alt+ArrowUp', 'Alt+ArrowDown', 'Enter', 'Shift+Alt+ArrowUp']) {
        await page.keyboard.press(key);
        await expect(editor(page)).toBeFocused();
        await expect(editor(page)).toHaveValue('. two');
    }
    await expect(tasks(page)).toHaveCount(3);
    expect(await blockData(page)).toEqual(before);

    await open(page, 'Journal');
    await expect(day(page, '2026-06-14').getByTestId('block')).toHaveCount(3);
    await expect(day(page, '2026-06-14').getByTestId('block')).toHaveText(['one', 'two', 'three']);
});

test('Backspace on an emptied task deletes the block and its children as one undo step', async ({ page }) => {
    await start(page);
    await page.evaluate(async () => {
        const { putRecord } = await import('/src/store.js');
        const hlc = n => `${String(1700000000000 + n).padStart(13, '0')}-0000-seed`;
        const at = '2026-06-14T09:00:00.000Z';
        await putRecord({ id: 'page:2026-06-14', type: 'page', hlc: hlc(0), base: null, deleted: false, data: { title: '2026-06-14', kind: 'journal', createdAt: at } });
        const block = (id, n, parentId, order, text) => putRecord({ id, type: 'block', hlc: hlc(n), base: null, deleted: false, data: { pageId: 'page:2026-06-14', parentId, order, text, createdAt: at } });
        await block('Bparent', 1, null, 'b', '. parent');
        await block('Bchild', 2, 'Bparent', 'b', 'child note');
        await block('Bnext', 3, null, 'c', '. next');
    });
    await page.goto('/#/tasks');
    await page.reload();
    await expect(tasks(page)).toHaveCount(2);

    await taskNamed(page, 'parent').locator('.block-view').click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('Backspace');
    await expect(editor(page)).toHaveValue('');
    await page.keyboard.press('Backspace');
    await expect.poll(() => storedTexts(page, '2026-06-14')).toEqual(['. next']);
    await expect(tasks(page)).toHaveCount(1);
    await expect(editor(page)).toHaveValue('. next');
    await expect(editor(page)).toBeFocused();

    await page.keyboard.press('Control+z');
    await expect.poll(() => storedTexts(page, '2026-06-14')).toEqual(['', '. next', 'child note']);
    await page.keyboard.press('Control+z');
    await expect.poll(() => storedTexts(page, '2026-06-14')).toEqual(['. next', '. parent', 'child note']);
    await expect(tasks(page)).toHaveCount(2);
    await expect(editor(page)).toHaveValue('. parent');
    await expect(editor(page)).toBeFocused();
});

test('the Tasks screen shows a save error when a write fails', async ({ page }) => {
    await start(page);
    await seedAndOpenTasks(page, '2026-06-14', ['. one']);
    await taskNamed(page, 'one').locator('.block-view').click();
    await page.evaluate(() => {
        IDBObjectStore.prototype.put = () => { throw new DOMException('quota', 'QuotaExceededError'); };
    });
    await page.keyboard.type('!');
    await expect(page.getByTestId('tasks-save-error')).toBeVisible();
});

async function seedParentWithChild(page) {
    await page.evaluate(async () => {
        const { putRecord } = await import('/src/store.js');
        const hlc = n => `${String(1700000000000 + n).padStart(13, '0')}-0000-seed`;
        const at = '2026-06-14T09:00:00.000Z';
        await putRecord({ id: 'page:2026-06-14', type: 'page', hlc: hlc(0), base: null, deleted: false, data: { title: '2026-06-14', kind: 'journal', createdAt: at } });
        const block = (id, n, parentId, order, text) => putRecord({ id, type: 'block', hlc: hlc(n), base: null, deleted: false, data: { pageId: 'page:2026-06-14', parentId, order, text, createdAt: at } });
        await block('Bparent', 1, null, 'b', '. parent');
        await block('Bchild', 2, 'Bparent', 'b', '. child');
    });
    await page.goto('/#/tasks');
    await page.reload();
    await expect(tasks(page)).toHaveCount(2);
}

test('Cmd-Enter on a parent with open sub-tasks offers to complete them, from the Tasks screen too', async ({ page }) => {
    await start(page);
    await seedParentWithChild(page);
    await taskNamed(page, 'parent').locator('.block-view').click();
    await page.keyboard.press('Control+Enter');
    const toast = page.getByRole('status');
    await expect(toast).toContainText('1 open sub-task');
    await toast.getByRole('button', { name: 'Complete them too' }).click();
    await expect.poll(() => storedTexts(page, '2026-06-14')).toEqual(['x child', 'x parent']);
    await expect(editor(page)).toHaveValue('x parent');
    await expect(editor(page)).toBeFocused();
    await page.keyboard.press('Control+z');
    await expect.poll(() => storedTexts(page, '2026-06-14')).toEqual(['. child', 'x parent']);
});

test('"/" opens the aliases on the Tasks screen, and accepting one rewrites the task with stateAt', async ({ page }) => {
    await start(page);
    await seedAndOpenTasks(page, '2026-06-14', ['. call bank']);
    await taskNamed(page, 'call bank').locator('.block-view').click();
    await page.keyboard.press('End');
    await page.keyboard.type(' /do');
    const popup = page.getByTestId('completion');
    await expect(popup.getByRole('option')).toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(editor(page)).toHaveValue('x call bank ');
    await expect(tasks(page)).toHaveCount(1);
    const stateAt = await page.evaluate(async () => (await (await import('/src/store.js')).allRecords('block'))[0].data.stateAt);
    expect(stateAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
});

test('Escape with the popup open on the Tasks screen closes only the popup', async ({ page }) => {
    await start(page);
    await seedParentWithChild(page);
    await taskNamed(page, 'parent').locator('.block-view').click();
    await page.keyboard.press('End');
    await page.keyboard.type(' /');
    await expect(page.getByTestId('completion')).toBeVisible();
    await page.keyboard.press('Control+Enter');
    await expect(page.getByRole('status')).toContainText('1 open sub-task');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('completion')).toHaveCount(0);
    await expect(page.getByRole('status')).toContainText('1 open sub-task');
});
