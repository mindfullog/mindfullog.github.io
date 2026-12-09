import { test, expect } from '@playwright/test';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function today() {
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    return { title: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`, weekday: WEEKDAYS[now.getDay()] };
}

const texts = page => page.getByTestId('block').evaluateAll(
    blocks => blocks.map(block => block.querySelector('textarea')?.value ?? block.textContent.trim()),
);

// Playwright types and reloads within milliseconds, faster than IndexedDB commits a write. A person cannot, so
// give the write 100ms, far below the time between a keystroke and Cmd-R.
async function reload(page) {
    await page.waitForTimeout(100);
    await page.reload();
}

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
});

test('the heading is today as YYYY-MM-DD with the weekday, and an empty block has focus', async ({ page }) => {
    const { title, weekday } = today();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(new RegExp(`^${title}`));
    await expect(page.getByTestId('weekday')).toHaveText(weekday);
    await expect(page.locator('textarea')).toBeFocused();
    await expect(page.locator('textarea')).toHaveValue('');
});

test('Enter makes a block, clicking edits it, Backspace on an empty block deletes it, and a reload keeps the result', async ({ page }) => {
    await page.keyboard.type('one');
    await page.keyboard.press('Enter');
    await page.keyboard.type('two');
    await page.keyboard.press('Enter');
    await page.keyboard.type('three');
    expect(await texts(page)).toEqual(['one', 'two', 'three']);

    await page.getByTestId('block').filter({ hasText: 'two' }).click();
    await expect(page.locator('textarea')).toHaveValue('two');
    await page.keyboard.type(' edited');
    await page.getByTestId('block').filter({ hasText: 'three' }).click();
    await expect(page.locator('textarea')).toHaveValue('three');

    for (let i = 0; i < 5; i++) await page.keyboard.press('Backspace');
    expect(await texts(page)).toEqual(['one', 'two edited', '']);
    await page.keyboard.press('Backspace');
    expect(await texts(page)).toEqual(['one', 'two edited']);
    await expect(page.locator('textarea')).toHaveValue('two edited');
    await page.keyboard.type('!');
    await expect(page.locator('textarea')).toHaveValue('two edited!');

    await reload(page);
    await expect(page.getByTestId('block')).toHaveCount(2);
    expect(await texts(page)).toEqual(['one', 'two edited!']);
    await expect(page.locator('textarea')).toHaveCount(0);
});

test('text typed just before a reload is kept', async ({ page }) => {
    await page.keyboard.type('quick');
    await reload(page);
    expect(await texts(page)).toEqual(['quick']);
});

test('Enter in the middle of the page inserts the new block between its neighbours', async ({ page }) => {
    await page.keyboard.type('a');
    await page.keyboard.press('Enter');
    await page.keyboard.type('c');
    await page.getByTestId('block').filter({ hasText: 'a' }).click();
    await page.keyboard.press('Enter');
    await page.keyboard.type('b');
    expect(await texts(page)).toEqual(['a', 'b', 'c']);
    await reload(page);
    expect(await texts(page)).toEqual(['a', 'b', 'c']);
});

test('a block is plain text, never HTML', async ({ page }) => {
    await page.keyboard.type('<b>bold</b>');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('block').first()).toHaveText('<b>bold</b>');
    await expect(page.locator('main b')).toHaveCount(0);
});

test('the editor font is at least 16px so iOS does not zoom', async ({ page }) => {
    const size = await page.locator('textarea').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(16);
});

test('the shell shows the navigation for this width with only Journal enabled', async ({ page }, testInfo) => {
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Journal' })).toHaveAttribute('aria-current', 'page');
    await expect(nav.getByRole('link')).toHaveCount(1);
    await expect(nav.getByText('Tasks')).toHaveAttribute('aria-disabled', 'true');

    const box = await nav.boundingBox();
    const viewport = page.viewportSize();
    if (testInfo.project.name === 'phone') {
        expect(box.y + box.height).toBeGreaterThan(viewport.height - 2);
        expect(box.width).toBeGreaterThan(viewport.width - 2);
    } else {
        expect(box.x).toBeLessThan(2);
        expect(box.width).toBeLessThan(300);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
