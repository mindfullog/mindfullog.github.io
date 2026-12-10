import { test, expect } from './fixtures.js';
import { depths, undo, redo } from './helpers.js';

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
});

const popup = page => page.getByTestId('completion');
const option = (page, name) => popup(page).getByRole('option', { name: `/${name}` });
const selected = page => popup(page).locator('[aria-selected=true]');

test('"/" opens the aliases and ArrowDown plus Enter makes the line a task without a new block', async ({ page }) => {
    await page.keyboard.type('/');
    await expect(popup(page).getByRole('option')).toHaveText(['/note', '/task', '/done', '/migrate', '/schedule', '/cancel', '/event', '/idea', '/priority', '/habit', '/move', '/pomo', '/med', '/date', '/future'].map(name => new RegExp(`${name}\\s*$`)));
    await expect(selected(page)).toHaveText(/\/note\s*$/);
    await page.keyboard.press('ArrowDown');
    await expect(selected(page)).toHaveText(/\/task\s*$/);
    await page.keyboard.press('Enter');
    await expect(popup(page)).toHaveCount(0);
    await expect(page.locator('textarea')).toHaveValue('. ');
    await expect(page.getByTestId('block')).toHaveCount(1);
    await page.keyboard.type('buy milk');
    await expect(page.locator('textarea')).toHaveValue('. buy milk');
});

test('ArrowUp wraps to the last alias', async ({ page }) => {
    await page.keyboard.type('/');
    await page.keyboard.press('ArrowUp');
    await expect(selected(page)).toHaveText(/\/future\s*$/);
});

test('Tab accepts without indenting, and a typed query narrows the list', async ({ page }) => {
    await page.keyboard.type('/ta');
    await expect(popup(page).getByRole('option')).toHaveCount(1);
    await page.keyboard.press('Tab');
    await expect(page.locator('textarea')).toHaveValue('. ');
    expect(await depths(page)).toEqual([0]);
});

test('Enter on a typed query accepts it and creates no block', async ({ page }) => {
    await page.keyboard.type('/ta');
    await page.keyboard.press('Enter');
    await expect(page.locator('textarea')).toHaveValue('. ');
    await expect(page.getByTestId('block')).toHaveCount(1);
});

test('Escape closes the popup and keeps the text; typing on does not reopen it', async ({ page }) => {
    await page.keyboard.type('/ta');
    await expect(popup(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(popup(page)).toHaveCount(0);
    await expect(page.locator('textarea')).toHaveValue('/ta');
    await page.keyboard.type('s');
    await expect(popup(page)).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('block')).toHaveCount(2);
});

test('a slash inside a word does not open the popup, one after a space does', async ({ page }) => {
    await page.keyboard.type('a/b');
    await expect(popup(page)).toHaveCount(0);
    await page.keyboard.type(' /');
    await expect(popup(page)).toBeVisible();
});

test('no match closes the popup, and a following Enter makes a new block', async ({ page }) => {
    await page.keyboard.type('/zzz');
    await expect(popup(page)).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('block')).toHaveCount(2);
});

test('the popup closes when the caret leaves the trigger, when the slash is deleted, and on blur', async ({ page }) => {
    await page.keyboard.type('buy /ta');
    await expect(popup(page)).toBeVisible();
    await page.keyboard.press('Home');
    await expect(popup(page)).toHaveCount(0);
    await page.keyboard.press('End');
    await expect(popup(page)).toBeVisible();
    for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace');
    await expect(popup(page)).toHaveCount(0);
    await page.keyboard.type('/');
    await expect(popup(page)).toBeVisible();
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await expect(popup(page)).toHaveCount(0);
});

test('each alias rewrites the signifier and keeps the rest of the line', async ({ page }) => {
    const textarea = page.locator('textarea');
    const cases = [['done', 'x buy milk '], ['migrate', '> buy milk '], ['cancel', '~ buy milk '], ['event', 'o buy milk '], ['idea', '! buy milk '], ['task', '. buy milk '], ['note', 'buy milk ']];
    for (const [name, expected] of cases) {
        await textarea.fill('. buy milk ');
        await page.keyboard.type(`/${name}`);
        await expect(popup(page)).toBeVisible();
        await page.keyboard.press('Enter');
        await expect(textarea).toHaveValue(expected);
    }
});

test('/priority toggles the star on and off', async ({ page }) => {
    const textarea = page.locator('textarea');
    await page.keyboard.type('. call bank /pri');
    await page.keyboard.press('Enter');
    await expect(textarea).toHaveValue('* . call bank ');
    await page.keyboard.type('/pri');
    await page.keyboard.press('Enter');
    await expect(textarea).toHaveValue('. call bank ');
});

test('Cmd-Z after accepting restores the typed query, and redo applies the alias again', async ({ page }) => {
    const textarea = page.locator('textarea');
    await page.keyboard.type('/ta');
    await page.keyboard.press('Enter');
    await expect(textarea).toHaveValue('. ');
    await undo(page);
    await expect(textarea).toHaveValue('/ta');
    await expect(page.getByTestId('block')).toHaveCount(1);
    await redo(page);
    await expect(textarea).toHaveValue('. ');
});

test('typing after an accepted alias is a separate undo step', async ({ page }) => {
    const textarea = page.locator('textarea');
    await page.keyboard.type('/ta');
    await page.keyboard.press('Enter');
    await page.keyboard.type('buy milk');
    await expect(textarea).toHaveValue('. buy milk');
    await undo(page);
    await expect(textarea).toHaveValue('. ');
    await undo(page);
    await expect(textarea).toHaveValue('/ta');
});

test('an accepted alias is saved and survives a reload', async ({ page }) => {
    await page.keyboard.type('/ta');
    await page.keyboard.press('Enter');
    await page.keyboard.type('buy milk');
    await expect.poll(() => page.evaluate(async () => {
        const { blocksOfPage } = await import('/src/store.js');
        const { pageId, journalTitle } = await import('/src/records.js');
        return (await blocksOfPage(pageId(journalTitle(new Date())))).map(block => block.data.text);
    })).toEqual(['. buy milk']);
    await page.reload();
    await expect(page.getByTestId('block').first().locator('.block-view')).toHaveText('buy milk');
    await expect(page.getByTestId('block').first()).toHaveAttribute('data-sig', '.');
});

test('clicking an alias accepts it and keeps focus in the editor', async ({ page }) => {
    await page.keyboard.type('/');
    await option(page, 'done').click();
    await expect(page.locator('textarea')).toHaveValue('x ');
    await expect(page.locator('textarea')).toBeFocused();
    await expect(popup(page)).toHaveCount(0);
});

test('the popup stays on screen and every alias can be reached, also deep in a line and low on the page', async ({ page }) => {
    const viewport = page.viewportSize();
    const inside = async () => {
        const box = await popup(page).boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
    };
    await page.keyboard.type('/');
    await expect(popup(page)).toBeVisible();
    await inside();
    await page.keyboard.press('Escape');
    await page.keyboard.type('a fairly long first line of text that wraps around the narrow editor and /');
    await expect(popup(page)).toBeVisible();
    await inside();
    await page.keyboard.press('Escape');
    for (let i = 0; i < 14; i++) {
        await page.keyboard.press('Enter');
        await page.keyboard.type(`line ${i}`);
    }
    await page.keyboard.press('Enter');
    await page.keyboard.type('/');
    await expect(popup(page)).toBeVisible();
    await inside();
    for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowDown');
    await expect(selected(page)).toHaveText(/\/priority\s*$/);
    await expect(selected(page)).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

const stored = page => page.evaluate(async () => {
    const { blocksOfPage } = await import('/src/store.js');
    const { pageId, journalTitle } = await import('/src/records.js');
    return (await blocksOfPage(pageId(journalTitle(new Date())))).map(block => ({ text: block.data.text, stateAt: block.data.stateAt }));
});

async function parentWithChild(page) {
    await page.keyboard.type('. parent');
    await page.keyboard.press('Enter');
    await page.locator('textarea').fill('. child');
    await page.keyboard.press('Tab');
    await page.getByTestId('block').filter({ hasText: 'parent' }).click();
    await page.keyboard.press('End');
}

test('an alias that changes the signifier stamps stateAt, and /priority does not', async ({ page }) => {
    const textarea = page.locator('textarea');
    await page.keyboard.type('. buy milk /pri');
    await page.keyboard.press('Enter');
    await expect(textarea).toHaveValue('* . buy milk ');
    await expect.poll(async () => (await stored(page))[0].text).toBe('* . buy milk ');
    // Typing the signifier stamped stateAt; /priority does not change it.
    const typed = (await stored(page))[0].stateAt;
    expect(typed).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    await page.waitForTimeout(20);
    await page.keyboard.type('/done');
    await page.keyboard.press('Enter');
    await expect(textarea).toHaveValue('* x buy milk ');
    await expect.poll(async () => (await stored(page))[0].stateAt).not.toBe(typed);
});

test('/done on a parent with open sub-tasks offers to complete them, like Cmd-Enter', async ({ page }) => {
    await parentWithChild(page);
    await page.keyboard.type(' /done');
    await page.keyboard.press('Enter');
    await expect(page.locator('textarea')).toHaveValue('x parent ');
    await expect(page.getByRole('status')).toContainText('1 open sub-task');
});

test('Escape with the popup open closes only the popup and leaves the toast', async ({ page }) => {
    await parentWithChild(page);
    await page.keyboard.type(' /');
    await expect(popup(page)).toBeVisible();
    await page.keyboard.press('Control+Enter');
    await expect(page.getByRole('status')).toContainText('1 open sub-task');
    await expect(popup(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(popup(page)).toHaveCount(0);
    await expect(page.getByRole('status')).toContainText('1 open sub-task');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('status')).toBeHidden();
});
