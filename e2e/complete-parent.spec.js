import { test, expect } from '@playwright/test';
import { blockNamed, undo } from './helpers.js';

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
});

const toast = page => page.getByRole('status');
const complete = page => page.keyboard.press('Control+Enter');

const storedTexts = page => page.evaluate(async () => {
    const { blocksOfPage } = await import('/src/store.js');
    const { pageId, journalTitle } = await import('/src/records.js');
    const blocks = await blocksOfPage(pageId(journalTitle(new Date())));
    return blocks.map(block => block.data.text).sort();
});

const sorted = texts => [...texts].sort();

// One block per [text, tabs] entry, written whole: Enter after a task pre-fills `. `, which `fill` replaces.
async function outline(page, lines) {
    const textarea = page.locator('textarea');
    for (const [index, [text, tabs]] of lines.entries()) {
        if (index > 0) await page.keyboard.press('Enter');
        await textarea.fill(text);
        for (let i = 0; i < tabs; i++) await page.keyboard.press('Tab');
        for (let i = 0; i < -tabs; i++) await page.keyboard.press('Shift+Tab');
    }
}

// A parent with two open sub-tasks at different depths, with a done task and a note between them.
async function parentWithSubtasks(page) {
    await outline(page, [['. parent', 0], ['. one', 1], ['x finished', 0], ['a note', 0], ['. two', 1]]);
    await blockNamed(page, 'parent').click();
}

const BEFORE = ['. parent', '. one', 'x finished', 'a note', '. two'];

test('completing a parent with 2 open sub-tasks offers to complete them too', async ({ page }) => {
    await parentWithSubtasks(page);
    await complete(page);
    await expect(page.locator('textarea')).toHaveValue('x parent');
    await expect(toast(page)).toContainText('2 open sub-tasks');
    await expect(toast(page).getByRole('button', { name: 'Complete them too' })).toBeVisible();
    await expect(toast(page).getByRole('button', { name: 'Undo' })).toBeVisible();
    await expect.poll(() => storedTexts(page)).toEqual(sorted(['x parent', ...BEFORE.slice(1)]));
});

test('"Complete them too" completes both sub-tasks, and Cmd-Z reopens them and not the parent', async ({ page }) => {
    await parentWithSubtasks(page);
    await complete(page);
    await toast(page).getByRole('button', { name: 'Complete them too' }).click();
    await expect(toast(page)).toBeHidden();
    await expect.poll(() => storedTexts(page)).toEqual(sorted(['x parent', 'x one', 'x finished', 'a note', 'x two']));
    const stamped = await page.evaluate(async () => {
        const { blocksOfPage } = await import('/src/store.js');
        const { pageId, journalTitle } = await import('/src/records.js');
        const blocks = await blocksOfPage(pageId(journalTitle(new Date())));
        return ['x one', 'x two'].map(text => Boolean(blocks.find(block => block.data.text === text).data.stateAt));
    });
    expect(stamped).toEqual([true, true]);

    await expect(page.locator('textarea')).toBeFocused();
    await undo(page);
    await expect.poll(() => storedTexts(page)).toEqual(sorted(['x parent', ...BEFORE.slice(1)]));
});

test('"Undo" on the toast reopens the parent', async ({ page }) => {
    await parentWithSubtasks(page);
    await complete(page);
    await toast(page).getByRole('button', { name: 'Undo' }).click();
    await expect(toast(page)).toBeHidden();
    await expect.poll(() => storedTexts(page)).toEqual(sorted(BEFORE));
});

test('one open sub-task reads in the singular', async ({ page }) => {
    await outline(page, [['. parent', 0], ['. child', 1]]);
    await blockNamed(page, 'parent').click();
    await complete(page);
    await expect(toast(page)).toContainText('1 open sub-task');
    await expect(toast(page)).not.toContainText('sub-tasks');
});

test('a parent with no open sub-tasks shows no toast', async ({ page }) => {
    await outline(page, [['. parent', 0], ['x finished', 1], ['a note', 0], ['. lone task', -1]]);
    await blockNamed(page, 'parent').click();
    await complete(page);
    await expect(page.locator('textarea')).toHaveValue('x parent');
    await expect(toast(page)).toBeHidden();
});

test('reopening a parent shows no toast', async ({ page }) => {
    await parentWithSubtasks(page);
    await complete(page);
    await expect(toast(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await complete(page);
    await expect(page.locator('textarea')).toHaveValue('. parent');
    await expect(toast(page)).toBeHidden();
});

test('Esc dismisses the toast and leaves the parent done', async ({ page }) => {
    await parentWithSubtasks(page);
    await complete(page);
    await expect(toast(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(toast(page)).toBeHidden();
    await expect.poll(() => storedTexts(page)).toEqual(sorted(['x parent', ...BEFORE.slice(1)]));
});

test('the next edit dismisses the toast', async ({ page }) => {
    await parentWithSubtasks(page);
    await complete(page);
    await expect(toast(page)).toBeVisible();
    await page.keyboard.type('!');
    await expect(toast(page)).toBeHidden();
});

test('the toast dismisses on its own after a few seconds', async ({ page }) => {
    await parentWithSubtasks(page);
    await complete(page);
    await expect(toast(page)).toBeVisible();
    await expect(toast(page)).toBeHidden({ timeout: 10_000 });
});

test('a new toast replaces the old one, so there is only one', async ({ page }) => {
    await outline(page, [['. first', 0], ['. a', 1], ['. second', -1], ['. b', 1], ['. c', 0]]);
    await blockNamed(page, 'first').click();
    await complete(page);
    await expect(toast(page)).toContainText('1 open sub-task');
    await blockNamed(page, 'second').click();
    await complete(page);
    await expect(toast(page)).toHaveCount(1);
    await expect(toast(page)).toContainText('2 open sub-tasks');
});

test('the toast sits above the bottom bar and inside the screen', async ({ page }) => {
    await parentWithSubtasks(page);
    await complete(page);
    const box = await toast(page).getByRole('button', { name: 'Undo' }).boundingBox();
    const nav = await page.getByRole('navigation', { name: 'Main' }).boundingBox();
    const viewport = page.viewportSize();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
    if (nav.y > viewport.height / 2) expect(box.y + box.height).toBeLessThanOrEqual(nav.y);
});
