import { test, expect } from '@playwright/test';
import { texts, depths, reload } from './helpers.js';

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
});

const type = async (page, text) => {
    await page.keyboard.type(text);
};

test('Tab and Shift-Tab nest and unnest blocks, and a 3-level outline survives a reload', async ({ page }) => {
    await type(page, 'root');
    await page.keyboard.press('Enter');
    await type(page, 'child');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await type(page, 'grand');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await type(page, 'grand two');
    await page.keyboard.press('Enter');
    await type(page, 'back at child');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    await type(page, 'second root');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');

    expect(await texts(page)).toEqual(['root', 'child', 'grand', 'grand two', 'back at child', 'second root']);
    expect(await depths(page)).toEqual([0, 1, 2, 2, 0, 0]);
    await expect(page.locator('textarea')).toHaveValue('second root');

    await reload(page);
    expect(await texts(page)).toEqual(['root', 'child', 'grand', 'grand two', 'back at child', 'second root']);
    expect(await depths(page)).toEqual([0, 1, 2, 2, 0, 0]);
});

test('Tab keeps focus and the caret, and does nothing on the first block', async ({ page }) => {
    await type(page, 'first');
    await page.keyboard.press('Tab');
    await expect(page.locator('textarea')).toBeFocused();
    expect(await depths(page)).toEqual([0]);
    await page.keyboard.press('Enter');
    await type(page, 'second');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Tab');
    await expect(page.locator('textarea')).toBeFocused();
    expect(await depths(page)).toEqual([0, 1]);
    await type(page, '-');
    await expect(page.locator('textarea')).toHaveValue('seco-nd');
    await page.keyboard.press('Shift+Tab');
    await type(page, '+');
    await expect(page.locator('textarea')).toHaveValue('seco-+nd');
    expect(await depths(page)).toEqual([0, 0]);
});

test('Enter on a block with children makes its new first child, and on a childless block a sibling right after it', async ({ page }) => {
    await type(page, 'parent');
    await page.keyboard.press('Enter');
    await type(page, 'kid');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await type(page, 'kid two');
    await page.getByTestId('block').filter({ hasText: 'parent' }).click();
    await page.keyboard.press('Enter');
    await type(page, 'new first');
    expect(await texts(page)).toEqual(['parent', 'new first', 'kid', 'kid two']);
    expect(await depths(page)).toEqual([0, 1, 1, 1]);

    await page.getByTestId('block').filter({ hasText: 'kid' }).first().click();
    await page.keyboard.press('Enter');
    await type(page, 'after kid');
    expect(await texts(page)).toEqual(['parent', 'new first', 'kid', 'after kid', 'kid two']);
    expect(await depths(page)).toEqual([0, 1, 1, 1, 1]);

    await reload(page);
    expect(await texts(page)).toEqual(['parent', 'new first', 'kid', 'after kid', 'kid two']);
    expect(await depths(page)).toEqual([0, 1, 1, 1, 1]);
});

test('Outdent leaves the following siblings under the old parent', async ({ page }) => {
    await type(page, 'p');
    await page.keyboard.press('Enter');
    await type(page, 'a');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await type(page, 'b');
    await page.getByTestId('block').filter({ hasText: /^\s*a\s*$/ }).click();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('textarea')).toBeFocused();
    await type(page, '!');
    await expect(page.locator('textarea')).toHaveValue('a!');
    expect(await texts(page)).toEqual(['p', 'b', 'a!']);
    expect(await depths(page)).toEqual([0, 1, 0]);
    await reload(page);
    expect(await texts(page)).toEqual(['p', 'b', 'a!']);
    expect(await depths(page)).toEqual([0, 1, 0]);
});

test('Backspace on an empty block focuses the previous visible block, a deeper one included', async ({ page }) => {
    await type(page, 'root');
    await page.keyboard.press('Enter');
    await type(page, 'deep');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Shift+Tab');
    expect(await depths(page)).toEqual([0, 1, 0]);
    await page.keyboard.press('Backspace');
    await expect(page.locator('textarea')).toHaveValue('deep');
    expect(await texts(page)).toEqual(['root', 'deep']);
});

test('Alt-Up and Alt-Down move a block with its children, keep the caret, stop at the edges, and survive a reload', async ({ page }) => {
    await type(page, 'one');
    await page.keyboard.press('Enter');
    await type(page, 'two');
    await page.keyboard.press('Enter');
    await type(page, 'kid');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await type(page, 'three');
    await page.keyboard.press('Shift+Tab');
    expect(await texts(page)).toEqual(['one', 'two', 'kid', 'three']);

    await page.getByTestId('block').filter({ hasText: /^\s*two\s*$/ }).click();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Alt+ArrowUp');
    await expect(page.locator('textarea')).toBeFocused();
    expect(await texts(page)).toEqual(['two', 'kid', 'one', 'three']);
    expect(await depths(page)).toEqual([0, 1, 0, 0]);
    await type(page, '-');
    await expect(page.locator('textarea')).toHaveValue('tw-o');

    await page.keyboard.press('Alt+ArrowUp');
    expect(await texts(page)).toEqual(['tw-o', 'kid', 'one', 'three']);

    await page.keyboard.press('Alt+ArrowDown');
    await page.keyboard.press('Alt+ArrowDown');
    expect(await texts(page)).toEqual(['one', 'three', 'tw-o', 'kid']);
    expect(await depths(page)).toEqual([0, 0, 0, 1]);
    await page.keyboard.press('Alt+ArrowDown');
    expect(await texts(page)).toEqual(['one', 'three', 'tw-o', 'kid']);

    await reload(page);
    expect(await texts(page)).toEqual(['one', 'three', 'tw-o', 'kid']);
    expect(await depths(page)).toEqual([0, 0, 0, 1]);
});

test('Alt-Up on the first child stays under its parent', async ({ page }) => {
    await type(page, 'p');
    await page.keyboard.press('Enter');
    await type(page, 'a');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await type(page, 'b');
    await page.keyboard.press('Alt+ArrowUp');
    expect(await texts(page)).toEqual(['p', 'b', 'a']);
    await page.keyboard.press('Alt+ArrowUp');
    expect(await texts(page)).toEqual(['p', 'b', 'a']);
    expect(await depths(page)).toEqual([0, 1, 1]);
});

test('five levels stay readable and inside the viewport', async ({ page }) => {
    const names = ['l0', 'l1', 'l2', 'l3', 'l4', 'l5'];
    for (const [index, name] of names.entries()) {
        if (index > 0) {
            await page.keyboard.press('Enter');
            await page.keyboard.press('Tab');
        }
        await type(page, `${name} some words to fill the line`);
    }
    expect(await depths(page)).toEqual([0, 1, 2, 3, 4, 5]);
    const viewport = page.viewportSize().width;
    const box = await page.locator('textarea').boundingBox();
    expect(box.x + box.width).toBeLessThanOrEqual(viewport);
    expect(box.width).toBeGreaterThanOrEqual(200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('Backspace on an empty parent deletes its whole subtree, and it stays gone after a reload', async ({ page }) => {
    await type(page, 'keep');
    await page.keyboard.press('Enter');
    await type(page, 'parent');
    await page.keyboard.press('Enter');
    await type(page, 'child');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await type(page, 'grandchild');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await type(page, 'after');
    await page.getByTestId('block').filter({ hasText: 'parent' }).click();
    await page.locator('textarea').fill('');
    expect(await texts(page)).toEqual(['keep', '', 'child', 'grandchild', 'after']);
    await page.keyboard.press('Backspace');
    expect(await texts(page)).toEqual(['keep', 'after']);
    await expect(page.locator('textarea')).toHaveValue('keep');
    expect(await depths(page)).toEqual([0, 0]);

    await reload(page);
    expect(await texts(page)).toEqual(['keep', 'after']);
    expect(await depths(page)).toEqual([0, 0]);
});

test('deleting an empty first parent focuses the next surviving block, never a deleted child', async ({ page }) => {
    await type(page, 'parent');
    await page.keyboard.press('Enter');
    await type(page, 'child');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Shift+Tab');
    await type(page, 'other');
    await page.getByTestId('block').filter({ hasText: 'parent' }).click();
    await page.locator('textarea').fill('');
    await page.keyboard.press('Backspace');
    expect(await texts(page)).toEqual(['other']);
    await expect(page.locator('textarea')).toHaveValue('other');
});

test('deleting the only top-level block with its children leaves one empty block', async ({ page }) => {
    await type(page, 'parent');
    await page.keyboard.press('Enter');
    await type(page, 'child');
    await page.keyboard.press('Tab');
    await page.getByTestId('block').filter({ hasText: 'parent' }).click();
    await page.locator('textarea').fill('');
    await page.keyboard.press('Backspace');
    expect(await texts(page)).toEqual(['']);
    await expect(page.locator('textarea')).toBeFocused();
    await reload(page);
    expect(await texts(page)).toEqual(['']);
});
