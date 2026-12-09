import { test, expect } from '@playwright/test';

const TODAY = new Date(2026, 5, 15, 10, 0);
const YESTERDAY = new Date(2026, 5, 14, 10, 0);

const fillers = Array.from({ length: 60 }, (_, i) => `today ${i + 1}`);

const day = (page, title) => page.locator(`[data-testid=day][data-title="${title}"]`);

// Plays one day's blocks straight into IndexedDB, the way an earlier session would have left them.
async function seedDay(page, title, texts, hlcBase) {
    await page.evaluate(async ([title, texts, hlcBase]) => {
        const ORDERS = 'bcdefghijklmnopqrstuvwxyz';
        const { putRecord } = await import('/src/store.js');
        const hlc = n => `${String(hlcBase + n).padStart(13, '0')}-0000-seed`;
        await putRecord({ id: `page:${title}`, type: 'page', hlc: hlc(0), base: null, deleted: false, data: { title, kind: 'journal', createdAt: `${title}T09:00:00.000Z` } });
        for (const [i, text] of texts.entries()) {
            await putRecord({ id: `B${title}-${i}`, type: 'block', hlc: hlc(i + 1), base: null, deleted: false, data: { pageId: `page:${title}`, parentId: null, order: ORDERS[Math.floor(i / 25)] + ORDERS[i % 25], text, createdAt: `${title}T09:00:00.000Z` } });
        }
    }, [title, texts, hlcBase]);
}

const stored = (page, title) => page.evaluate(async title => {
    const { blocksOfPage } = await import('/src/store.js');
    return (await blocksOfPage(`page:${title}`)).map(block => block.data.text).sort();
}, title);

test('a block written on yesterday\'s page shows below today after scrolling', async ({ page }) => {
    await page.clock.install({ time: YESTERDAY });
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('written yesterday');
    await expect.poll(() => stored(page, '2026-06-14')).toEqual(['written yesterday']);

    await page.clock.setFixedTime(TODAY);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^2026-06-15/);
    await seedDay(page, '2026-06-15', fillers, 1700000000000);
    await page.reload();
    await expect(page.getByTestId('block')).toHaveCount(fillers.length);
    await expect(day(page, '2026-06-14')).toHaveCount(0);

    await page.mouse.wheel(0, 100000);
    await expect(day(page, '2026-06-14')).toHaveCount(1);
    await expect(day(page, '2026-06-14').getByRole('heading', { level: 2 })).toHaveText(/^2026-06-14/);
    await expect(day(page, '2026-06-14').getByTestId('weekday')).toHaveText('Sunday');
    await expect(day(page, '2026-06-14').getByTestId('block')).toHaveText('written yesterday');
    const order = await page.locator('[data-testid=day]').evaluateAll(days => days.map(el => el.dataset.title));
    expect(order).toEqual(['2026-06-15', '2026-06-14']);
});

test('earlier days load newest first, empty days are skipped, and loading ends at the oldest', async ({ page }) => {
    await page.clock.install({ time: TODAY });
    await page.goto('/');
    await seedDay(page, '2026-06-15', fillers, 1700000000000);
    for (let d = 1; d <= 20; d++) {
        const title = `2026-05-${String(d).padStart(2, '0')}`;
        if (d !== 10) await seedDay(page, title, [`note ${title}`], 1700000000000 + d * 100);
    }
    await seedDay(page, '2026-05-10', [], 1700000009000);
    await page.reload();
    await expect(day(page, '2026-05-20')).toHaveCount(0);

    const titles = () => page.locator('[data-testid=day]').evaluateAll(days => days.map(el => el.dataset.title));
    for (let i = 0; i < 10; i++) {
        await page.mouse.wheel(0, 100000);
        await page.waitForTimeout(100);
    }
    await expect(day(page, '2026-05-01')).toHaveCount(1);
    const all = await titles();
    expect(all[0]).toBe('2026-06-15');
    expect(all.slice(1)).toEqual([...all.slice(1)].sort().reverse());
    expect(all).toHaveLength(20);
    expect(all).not.toContain('2026-05-10');
});

test('editing a block on an earlier day saves to that day\'s page', async ({ page }) => {
    await page.clock.install({ time: TODAY });
    await page.goto('/');
    await seedDay(page, '2026-06-14', ['first', 'second'], 1700000000000);
    await page.reload();
    await expect(day(page, '2026-06-14').getByTestId('block')).toHaveCount(2);

    await day(page, '2026-06-14').getByTestId('block').filter({ hasText: 'second' }).click();
    await expect(day(page, '2026-06-14').locator('textarea')).toHaveValue('second');
    await page.keyboard.type(' edited');
    await page.keyboard.press('Enter');
    await page.keyboard.type('third');
    await expect.poll(() => stored(page, '2026-06-14')).toEqual(['first', 'second edited', 'third']);
    expect(await stored(page, '2026-06-15')).toEqual([]);
    await expect(day(page, '2026-06-14').getByTestId('block')).toHaveCount(3);

    await page.reload();
    await expect(day(page, '2026-06-14').getByTestId('block')).toHaveText(['first', 'second edited', 'third']);
});

test('focus moves between pages, and the page left shows rendered text again', async ({ page }) => {
    await page.clock.install({ time: TODAY });
    await page.goto('/');
    await seedDay(page, '2026-06-14', ['**old**'], 1700000000000);
    await page.reload();
    await expect(day(page, '2026-06-14').getByTestId('block')).toHaveCount(1);
    await expect(page.locator('textarea')).toHaveCount(1);
    await expect(day(page, '2026-06-15').locator('textarea')).toBeFocused();

    await day(page, '2026-06-14').getByTestId('block').click();
    await expect(day(page, '2026-06-14').locator('textarea')).toBeFocused();
    await expect(page.locator('textarea')).toHaveCount(1);

    await day(page, '2026-06-15').locator('[data-testid=block]').click();
    await expect(day(page, '2026-06-15').locator('textarea')).toBeFocused();
    await expect(page.locator('textarea')).toHaveCount(1);
    await expect(day(page, '2026-06-14').getByTestId('block').locator('strong')).toHaveText('old');
});

test('only today\'s page record is created when earlier days exist', async ({ page }) => {
    await page.clock.install({ time: TODAY });
    await page.goto('/');
    await seedDay(page, '2026-06-14', ['kept'], 1700000000000);
    await page.reload();
    await expect(day(page, '2026-06-14').getByTestId('block')).toHaveCount(1);
    const pages = await page.evaluate(async () => (await (await import('/src/store.js')).allRecords('page')).map(record => record.id).sort());
    expect(pages).toEqual(['page:2026-06-14', 'page:2026-06-15']);
});

test('dragging works inside an earlier day and does not move a block onto another page', async ({ page }) => {
    await page.clock.install({ time: TODAY });
    await page.goto('/');
    await seedDay(page, '2026-06-14', ['a', 'b', 'c'], 1700000000000);
    await page.reload();
    const earlier = day(page, '2026-06-14').getByTestId('block');
    await expect(earlier).toHaveCount(3);
    await expect(page.getByTestId('block')).toHaveCount(4);

    const drag = async (handle, target, y) => {
        const from = await handle.boundingBox();
        const box = await target.boundingBox();
        await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + 10, box.y + box.height * y, { steps: 6 });
        await page.mouse.up();
    };

    await drag(earlier.nth(0).getByTestId('drag-handle'), earlier.nth(2), 0.9);
    await expect(earlier).toHaveText(['b', 'c', 'a']);
    await expect.poll(() => page.evaluate(async () => {
        const { blocksOfPage } = await import('/src/store.js');
        return (await blocksOfPage('page:2026-06-14')).sort((x, y) => (x.data.order < y.data.order ? -1 : 1)).map(block => block.data.text);
    })).toEqual(['b', 'c', 'a']);

    await drag(earlier.nth(0).getByTestId('drag-handle'), day(page, '2026-06-15').getByTestId('block').first(), 0.9);
    await expect(earlier).toHaveText(['b', 'c', 'a']);
    await expect(day(page, '2026-06-15').getByTestId('block')).toHaveCount(1);
});
