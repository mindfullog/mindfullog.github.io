import { test, expect } from './fixtures.js';
import { today, storedTexts } from './helpers.js';

const overlay = page => page.getByTestId('shortcut-overlay');
const field = page => page.locator('textarea:focus');
const hash = page => page.evaluate(() => location.hash);

async function typeInBlock(page, text) {
    await page.goto('/');
    await expect(field(page)).toBeFocused();
    await page.keyboard.type(text);
    await expect.poll(() => storedTexts(page, today().title)).toEqual([text]);
}

async function choose(page, label) {
    await page.goto('/#/settings');
    await page.getByTestId('keyboard-settings').getByLabel(label).check();
}

test.beforeEach(() => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
});

test('demo 1: the default Alt leader starts n t in a block and leaves the block text alone', async ({ page }) => {
    const problems = [];
    page.on('pageerror', err => problems.push(err.stack));
    await page.goto('/#/settings');
    await expect(page.getByTestId('keyboard-settings').getByLabel('Alt+g / Alt+n')).toBeChecked();
    await typeInBlock(page, 'first');
    await page.keyboard.press('Alt+n');
    await expect(overlay(page)).toBeVisible();
    await expect(overlay(page)).toContainText('Priority task');
    await page.keyboard.press('t');
    await expect(overlay(page)).toBeHidden();
    await expect(field(page)).toHaveValue('. ');
    await page.keyboard.type('buy milk');
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await storedTexts(page, today().title)).sort()).toEqual(['. buy milk', 'first']);

    // Alt+g c opens the Calendar and the edited block is saved.
    await page.goto('/');
    await expect(field(page)).toBeFocused();
    await page.keyboard.type('second');
    await page.keyboard.press('Alt+g');
    await page.keyboard.press('c');
    expect(await hash(page)).toBe('#/calendar');
    await expect.poll(async () => (await storedTexts(page, today().title)).sort()).toEqual(['. buy milk', 'first', 'second']);
    expect(problems).toEqual([]);
});

test('demo 2: Ctrl+; g c in a block opens the Calendar, and the overlay first lists the roots', async ({ page }) => {
    await choose(page, 'Ctrl+;');
    await typeInBlock(page, 'note');
    await page.keyboard.press('Control+;');
    await expect(overlay(page)).toBeVisible();
    await expect(overlay(page)).toContainText('Go');
    await expect(overlay(page)).toContainText('New');
    await page.keyboard.press('g');
    await expect(overlay(page)).toContainText('Calendar');
    await page.keyboard.press('c');
    expect(await hash(page)).toBe('#/calendar');
    await expect.poll(() => storedTexts(page, today().title)).toEqual(['note']);
});

test('demo 3: Ctrl+d n e in a block appends an event block', async ({ page }) => {
    await choose(page, /^Ctrl\+d/);
    await expect(page.getByTestId('keyboard-settings')).toContainText('replaces forward delete');
    await typeInBlock(page, 'abc');
    await page.keyboard.press('Home');
    await page.keyboard.press('Control+d');
    await page.keyboard.press('n');
    await page.keyboard.press('e');
    await expect(field(page)).toHaveValue('o ');
    await expect.poll(async () => (await storedTexts(page, today().title)).sort()).toEqual(['abc', 'o ']);
});

test('demo 4-5: Off disables the leader, the choice survives a reload and the overlay shows it', async ({ page }) => {
    await choose(page, /^Off/);
    await typeInBlock(page, 'x1');
    await page.keyboard.press('Alt+n');
    await expect(overlay(page)).toBeHidden();
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('n');
    await page.keyboard.press('t');
    await expect(field(page)).toHaveValue('. ');

    await page.goto('/#/settings');
    await page.reload();
    await expect(page.getByTestId('keyboard-settings').getByLabel(/^Off/)).toBeChecked();
    await page.getByTestId('show-shortcuts').click();
    await expect(page.getByTestId('shortcut-in-block')).toHaveText('In a block: Esc first');
    await page.keyboard.press('Escape');

    // Changing the setting updates the overlay and the tooltips without a reload.
    await page.getByTestId('keyboard-settings').getByLabel('Ctrl+;').check();
    await expect(page.locator('.app-nav a[href="#/calendar"]')).toHaveAttribute('title', 'Calendar (g c · in a block: Ctrl+; g c)');
    await page.getByTestId('show-shortcuts').click();
    await expect(page.getByTestId('shortcut-in-block')).toHaveText('In a block: Ctrl+; n t (new task)');
});

test('a key the editor handles ends the sequence, and the leader is ignored outside block editors', async ({ page }) => {
    await typeInBlock(page, 'one');
    await page.keyboard.press('Alt+n');
    await expect(overlay(page)).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(overlay(page)).toBeHidden();
    await page.keyboard.type('o');
    await expect(field(page)).toHaveValue('o');

    await page.goto('/#/settings');
    await page.locator('input[type=number]').first().focus();
    await page.keyboard.press('Alt+g');
    await expect(overlay(page)).toBeHidden();
});
