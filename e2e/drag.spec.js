import { test, expect } from '@playwright/test';
import { texts, depths, reload } from './helpers.js';

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
});

async function build(page, lines) {
    for (const [index, [text, tabs]] of lines.entries()) {
        if (index > 0) await page.keyboard.press('Enter');
        await page.keyboard.type(text);
        for (let i = 0; i < tabs; i++) await page.keyboard.press('Tab');
        for (let i = 0; i < -tabs; i++) await page.keyboard.press('Shift+Tab');
    }
}

// Touch on the phone project (CDP touch events become pointerType "touch"), the mouse on desktop.
async function drag(page, handle, target, { x = 0, y = 0.75 } = {}) {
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

const row = (page, index) => page.getByTestId('block').nth(index);
const handle = (page, index) => row(page, index).getByTestId('drag-handle');
const textStart = async (page, index) => (await row(page, index).locator('.block-text').boundingBox()).x - (await row(page, index).boundingBox()).x;

test('dragging a block to the lower half of another drops it after, and the order survives a reload', async ({ page }) => {
    await build(page, [['one', 0], ['two', 0], ['three', 0]]);
    await drag(page, handle(page, 0), row(page, 2), { x: 10, y: 0.9 });
    expect(await texts(page)).toEqual(['two', 'three', 'one']);
    expect(await depths(page)).toEqual([0, 0, 0]);
    await reload(page);
    expect(await texts(page)).toEqual(['two', 'three', 'one']);
});

test('dragging to the upper half of a block drops it before', async ({ page }) => {
    await build(page, [['one', 0], ['two', 0], ['three', 0]]);
    await drag(page, handle(page, 2), row(page, 0), { x: 10, y: 0.1 });
    expect(await texts(page)).toEqual(['three', 'one', 'two']);
});

test('dragging a block right of another block makes it that block\'s child, and survives a reload', async ({ page }) => {
    await build(page, [['parent', 0], ['other', 0], ['third', 0]]);
    await drag(page, handle(page, 2), row(page, 0), { x: await textStart(page, 0) + 60, y: 0.5 });
    expect(await texts(page)).toEqual(['parent', 'third', 'other']);
    expect(await depths(page)).toEqual([0, 1, 0]);
    await reload(page);
    expect(await texts(page)).toEqual(['parent', 'third', 'other']);
    expect(await depths(page)).toEqual([0, 1, 0]);
});

test('dragging a parent moves its whole subtree, and a drop into its own subtree does nothing', async ({ page }) => {
    await build(page, [['p', 0], ['c', 1], ['gc', 1], ['q', -2]]);
    expect(await depths(page)).toEqual([0, 1, 2, 0]);
    await drag(page, handle(page, 0), row(page, 2), { x: 10, y: 0.9 });
    expect(await texts(page)).toEqual(['p', 'c', 'gc', 'q']);
    expect(await depths(page)).toEqual([0, 1, 2, 0]);
    await drag(page, handle(page, 0), row(page, 3), { x: 10, y: 0.9 });
    expect(await texts(page)).toEqual(['q', 'p', 'c', 'gc']);
    expect(await depths(page)).toEqual([0, 0, 1, 2]);
    await reload(page);
    expect(await texts(page)).toEqual(['q', 'p', 'c', 'gc']);
    expect(await depths(page)).toEqual([0, 0, 1, 2]);
});

test('a drop indicator shows where the block will land while dragging', async ({ page }) => {
    await build(page, [['one', 0], ['two', 0]]);
    const from = await handle(page, 0).boundingBox();
    const box = await row(page, 1).boundingBox();
    if (test.info().project.use.hasTouch) {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from.x + 4, y: from.y + 10 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + 10, y: box.y + box.height * 0.9 }] });
        await expect(page.getByTestId('drop-indicator')).toBeVisible();
        await expect(page.getByTestId('drop-indicator')).toHaveAttribute('data-position', 'after');
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
        await page.mouse.move(from.x + 4, from.y + 10);
        await page.mouse.down();
        await page.mouse.move(box.x + 10, box.y + box.height * 0.9, { steps: 4 });
        await expect(page.getByTestId('drop-indicator')).toBeVisible();
        await expect(page.getByTestId('drop-indicator')).toHaveAttribute('data-position', 'after');
        await page.mouse.up();
    }
    await expect(page.getByTestId('drop-indicator')).toBeHidden();
});
