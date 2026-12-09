import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
});

// Like the reload helper in helpers.js, but compares raw text: a rendered block no longer shows its raw text.
async function reloadWhenSaved(page, saved) {
    await expect.poll(() => page.evaluate(async () => {
        const { blocksOfPage } = await import('/src/store.js');
        const { pageId, journalTitle } = await import('/src/records.js');
        return (await blocksOfPage(pageId(journalTitle(new Date())))).map(block => block.data.text);
    })).toEqual(saved);
    await page.reload();
}

test('Shift-Enter adds a line inside the block, Enter still makes a new block', async ({ page }) => {
    const editor = page.locator('textarea');
    await page.keyboard.type('first');
    const height = await editor.evaluate(el => el.offsetHeight);
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('second');
    await expect(editor).toHaveValue('first\nsecond');
    expect(await editor.evaluate(el => el.offsetHeight)).toBeGreaterThan(height);
    await expect(page.getByTestId('block')).toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('block')).toHaveCount(2);
});

test('a multi-line block renders markdown with its line breaks and keeps them after a reload', async ({ page }) => {
    await page.keyboard.type('**bold**');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('second line');
    await page.keyboard.press('Enter');
    await page.keyboard.type('plain');
    await page.getByRole('heading', { level: 1 }).click();
    await reloadWhenSaved(page, ['**bold**\nsecond line', 'plain']);

    const first = page.getByTestId('block').first();
    await expect(first.locator('strong')).toHaveText('bold');
    await expect(first.locator('br')).toHaveCount(1);
    await expect(first.locator('p')).toHaveCount(0);
    expect(await first.locator('strong').evaluate(el => getComputedStyle(el).fontWeight)).toBe('700');
    const lines = await first.evaluate(el => el.innerText.split('\n'));
    expect(lines).toEqual(['bold', 'second line']);
    await expect(page.getByTestId('block').nth(1)).toHaveText('plain');

    await first.click();
    await expect(page.locator('textarea')).toHaveValue('**bold**\nsecond line');
});

test('a single-line block is as tall as a plain line, with no paragraph margin', async ({ page }) => {
    await page.keyboard.type('a *line*');
    await page.keyboard.press('Enter');
    await page.keyboard.type('next');
    await page.getByRole('heading', { level: 1 }).click();
    const [first, second] = await page.getByTestId('block').evaluateAll(blocks => blocks.map(block => block.getBoundingClientRect().height));
    expect(first).toBe(second);
});

test('rendered blocks lose script, event handlers and Alpine attributes', async ({ page }) => {
    await page.evaluate(() => { window.hacked = []; });
    const attacks = [
        '<img src=x onerror="window.hacked.push(1)">',
        '<div x-data="{}" @click="window.hacked.push(2)" :title="window.hacked.push(3)" x-init="window.hacked.push(4)">div</div>',
        '<script>window.hacked.push(5)</script>',
        '[js](javascript:window.hacked.push(6))',
    ];
    for (const attack of attacks) {
        await page.keyboard.type(attack);
        await page.keyboard.press('Enter');
    }

    const html = (await page.locator('.block-view').evaluateAll(views => views.map(view => view.innerHTML))).join('\n');
    expect(html).not.toMatch(/onerror|x-data|x-init|@click|:title|<script|javascript:/);
    await expect(page.locator('main img')).toHaveCount(1);
    await expect(page.locator('main li .block-view div', { hasText: 'div' })).toHaveCount(1);
    await page.locator('main li .block-view div', { hasText: 'div' }).click({ force: true });
    expect(await page.evaluate(() => window.hacked)).toEqual([]);
});

test('links open in a new tab safely and clicking one does not start editing', async ({ page, context }) => {
    await context.route('https://links.test/**', route => route.fulfill({ contentType: 'text/html', body: 'ok' }));
    await page.keyboard.type('see [the site](https://links.test/x) now');
    await page.keyboard.press('Enter');

    const link = page.getByRole('link', { name: 'the site' });
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(link).toHaveAttribute('target', '_blank');
    const popup = page.waitForEvent('popup');
    await link.click();
    expect((await popup).url()).toBe('https://links.test/x');
    await expect(page.locator('textarea')).toHaveValue('');

    await page.getByTestId('block').first().getByText('now').click();
    await expect(page.locator('textarea')).toHaveValue('see [the site](https://links.test/x) now');
});

test('HTML typed into a block is sanitised, not shown as text', async ({ page }) => {
    await page.keyboard.type('<b>bold</b>');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('block').first().locator('b')).toHaveText('bold');
});
