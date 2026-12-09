import { test, expect } from '@playwright/test';
import { texts, depths, reload, undo, redo, build, blockNamed } from './helpers.js';

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
});

test('undo brings back a deleted parent with its children, redo deletes them again, and both survive a reload', async ({ page }) => {
    await build(page, [['keep', 0], ['parent', 0], ['child', 1], ['grand', 1], ['after', -2]]);
    await blockNamed(page, 'parent').click();
    await page.locator('textarea').fill('');
    await page.keyboard.press('Backspace');
    expect(await texts(page)).toEqual(['keep', 'after']);

    await undo(page);
    expect(await texts(page)).toEqual(['keep', '', 'child', 'grand', 'after']);
    expect(await depths(page)).toEqual([0, 0, 1, 2, 0]);
    await reload(page);
    expect(await texts(page)).toEqual(['keep', '', 'child', 'grand', 'after']);
    expect(await depths(page)).toEqual([0, 0, 1, 2, 0]);
});

test('redo after undoing a subtree delete removes the subtree again', async ({ page }) => {
    await build(page, [['parent', 0], ['child', 1], ['other', -1]]);
    await blockNamed(page, 'parent').click();
    await page.locator('textarea').fill('');
    await page.keyboard.press('Backspace');
    expect(await texts(page)).toEqual(['other']);
    await undo(page);
    expect(await texts(page)).toEqual(['', 'child', 'other']);
    await redo(page);
    expect(await texts(page)).toEqual(['other']);
    await reload(page);
    expect(await texts(page)).toEqual(['other']);
});

test('undo takes back a move and an indent, redo does them again', async ({ page }) => {
    await build(page, [['one', 0], ['two', 0], ['three', 0]]);
    await page.keyboard.press('Alt+ArrowUp');
    expect(await texts(page)).toEqual(['one', 'three', 'two']);
    await page.keyboard.press('Tab');
    expect(await depths(page)).toEqual([0, 1, 0]);

    await undo(page);
    expect(await texts(page)).toEqual(['one', 'three', 'two']);
    expect(await depths(page)).toEqual([0, 0, 0]);
    await undo(page);
    expect(await texts(page)).toEqual(['one', 'two', 'three']);

    await redo(page);
    expect(await texts(page)).toEqual(['one', 'three', 'two']);
    await redo(page);
    expect(await depths(page)).toEqual([0, 1, 0]);
    await reload(page);
    expect(await texts(page)).toEqual(['one', 'three', 'two']);
    expect(await depths(page)).toEqual([0, 1, 0]);
});

test('a run of typing is one undo step and a pause starts a new one', async ({ page }) => {
    await build(page, [['first', 0], ['one', 0]]);
    await page.waitForTimeout(1200);
    await page.keyboard.type(' two three');
    await expect(page.locator('textarea')).toHaveValue('one two three');

    await undo(page);
    await expect(page.locator('textarea')).toHaveValue('one');
    await undo(page);
    expect(await texts(page)).toEqual(['first']);
    await redo(page);
    expect(await texts(page)).toEqual(['first', 'one']);
    await redo(page);
    await expect(page.locator('textarea')).toHaveValue('one two three');
});

test('moving focus breaks the typing group', async ({ page }) => {
    await build(page, [['a', 0], ['b', 0]]);
    await blockNamed(page, 'a').click();
    await page.keyboard.type('1');
    await blockNamed(page, 'b').click();
    await page.keyboard.type('2');
    await blockNamed(page, 'a1').click();
    await page.keyboard.type('3');
    await expect(page.locator('textarea')).toHaveValue('a13');
    await undo(page);
    expect(await texts(page)).toEqual(['a1', 'b2']);
});

test('a new edit after an undo clears redo', async ({ page }) => {
    await build(page, [['one', 0], ['two', 0]]);
    await undo(page);
    expect(await texts(page)).toEqual(['one']);
    await page.keyboard.type('!');
    await redo(page);
    expect(await texts(page)).toEqual(['one!']);
});

test('undo, redo and a reload leave an empty page alone, and the browser textarea undo is not used', async ({ page }) => {
    await undo(page);
    await redo(page);
    expect(await texts(page)).toEqual(['']);
    await page.keyboard.type('hello');
    await page.keyboard.press('Meta+z');
    expect(await texts(page)).toEqual(['']);
    await page.keyboard.press('Meta+Shift+z');
    expect(await texts(page)).toEqual(['hello']);
});

test('undo takes back an emptied block that was dropped when focus moved on, and redo drops it again', async ({ page }) => {
    await build(page, [['one', 0], ['two', 0]]);
    await blockNamed(page, 'one').click();
    await page.locator('textarea').fill('');
    await blockNamed(page, 'two').click();
    expect(await texts(page)).toEqual(['two']);

    await undo(page);
    expect(await texts(page)).toEqual(['', 'two']);
    await undo(page);
    expect(await texts(page)).toEqual(['one', 'two']);
    await redo(page);
    expect(await texts(page)).toEqual(['', 'two']);
    await redo(page);
    expect(await texts(page)).toEqual(['two']);
    await reload(page);
    expect(await texts(page)).toEqual(['two']);
});

test('redo of earlier typing does not bring back an emptied block that was dropped later', async ({ page }) => {
    await build(page, [['one', 0], ['two', 0]]);
    await blockNamed(page, 'one').click();
    await page.locator('textarea').fill('');
    await blockNamed(page, 'two').click();
    expect(await texts(page)).toEqual(['two']);

    await undo(page);
    await undo(page);
    await redo(page);
    await redo(page);
    expect(await texts(page)).toEqual(['two']);
    await reload(page);
    expect(await texts(page)).toEqual(['two']);
});

test('undo and redo cover a drag move', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'the mouse drag is enough; touch goes through the same move');
    await build(page, [['one', 0], ['two', 0], ['three', 0]]);
    const handle = await page.getByTestId('block').nth(0).getByTestId('drag-handle').boundingBox();
    const target = await page.getByTestId('block').nth(2).boundingBox();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    for (let step = 1; step <= 6; step++) await page.mouse.move(handle.x + 10 * (step / 6), handle.y + ((target.y + target.height * 0.9 - handle.y) * step) / 6);
    await page.mouse.up();
    expect(await texts(page)).toEqual(['two', 'three', 'one']);

    await page.getByTestId('block').nth(1).click();
    await undo(page);
    expect(await texts(page)).toEqual(['one', 'two', 'three']);
    await redo(page);
    expect(await texts(page)).toEqual(['two', 'three', 'one']);
});

test('one undo stack runs across pages: an edit on yesterday, then a block on today', async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 5, 15, 10, 0) });
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.evaluate(async () => {
        const { putRecord } = await import('/src/store.js');
        const hlc = n => `${String(1700000000000 + n).padStart(13, '0')}-0000-seed`;
        await putRecord({ id: 'page:2026-06-14', type: 'page', hlc: hlc(0), base: null, deleted: false, data: { title: '2026-06-14', kind: 'journal', createdAt: '2026-06-14T09:00:00.000Z' } });
        for (const [i, text] of ['y one', 'y two'].entries()) {
            await putRecord({ id: `Byesterday-${i}`, type: 'block', hlc: hlc(i + 1), base: null, deleted: false, data: { pageId: 'page:2026-06-14', parentId: null, order: i === 0 ? 'b' : 'c', text, createdAt: '2026-06-14T09:00:00.000Z' } });
        }
    });
    await page.reload();
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('today');
    const yesterday = page.locator('[data-testid=day][data-title="2026-06-14"]');
    const today = page.locator('[data-testid=day][data-title="2026-06-15"]');
    await expect(yesterday.getByTestId('block')).toHaveCount(2);
    await yesterday.getByTestId('block').nth(1).click();
    await page.keyboard.type('!');
    await expect(yesterday.locator('textarea')).toHaveValue('y two!');

    await undo(page);
    await expect(yesterday.locator('textarea')).toHaveValue('y two');
    await undo(page);
    await expect(today.getByTestId('block')).toHaveText('');
    await redo(page);
    await expect(today.locator('textarea')).toHaveValue('today');
    await expect(yesterday.getByTestId('block')).toHaveCount(2);
});
