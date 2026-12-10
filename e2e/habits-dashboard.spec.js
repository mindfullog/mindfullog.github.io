import { test, expect } from '@playwright/test';
import { loadControlled } from './helpers.js';

// Wednesday 2026-12-09.
const TODAY = new Date(2026, 11, 9, 10, 0);

const screen = page => page.getByTestId('habits-screen');
const card = (page, name) => screen(page).locator(`[data-testid=habit-card][data-habit="${name}"]`);
const navLink = page => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Habits' });

const seedPage = (page, title, text) => page.evaluate(async ([title, text]) => {
    const { putRecord } = await import('/src/store.js');
    const id = `page:${title}`;
    await putRecord({ id, type: 'page', hlc: '0000000001000-0000-seed', base: null, deleted: false, data: { title, kind: 'named', createdAt: '2026-12-09T09:00:00.000Z' } });
    await putRecord({ id: `B-${title}`, type: 'block', hlc: '0000000002000-0000-seed', base: null, deleted: false, data: { pageId: id, parentId: null, order: 'n', text, createdAt: '2026-12-09T09:00:00.000Z' } });
}, [title, text]);

const seedEntries = (page, days, text) => page.evaluate(async ([days, text]) => {
    const { putRecord } = await import('/src/store.js');
    for (const day of days) {
        const id = `page:${day}`;
        await putRecord({ id, type: 'page', hlc: '0000000001000-0000-seed', base: null, deleted: false, data: { title: day, kind: 'journal', createdAt: `${day}T09:00:00.000Z` } });
        await putRecord({ id: `B-${day}-${text}`, type: 'block', hlc: '0000000002000-0000-seed', base: null, deleted: false, data: { pageId: id, parentId: null, order: 'n', text, createdAt: `${day}T09:00:00.000Z` } });
    }
}, [days, text]);

async function start(page) {
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
}

// What Chart.js is drawing, read from the chart instance on the canvas, not from the data attributes.
const drawn = async (page, name) => {
    const canvas = card(page, name).locator('canvas');
    if ((await canvas.count()) === 0) return null;
    return canvas.evaluate(element => {
        const chart = window.Chart.getChart(element);
        return chart && { labels: chart.data.labels, datasets: chart.data.datasets.map(set => ({ type: set.type, data: set.data })) };
    });
};

test('three water entries today draw a 750 bar and a goal line at 2000', async ({ page }) => {
    await start(page);
    await seedPage(page, 'habits/water', 'type:: quantified\nparams:: amount ml\ngoal:: 2000');
    await page.reload();
    await expect(page.locator('textarea')).toBeFocused();
    for (const text of ['= water 250', '= water 250', '= water 250']) {
        await page.keyboard.type(text);
        await page.keyboard.press('Enter');
    }
    await expect(page.getByTestId('habit-entry')).toHaveCount(3);
    await navLink(page).click();
    await expect(page).toHaveURL(/#\/habits$/);
    await expect(navLink(page)).toHaveAttribute('aria-current', 'page');

    const water = card(page, 'water');
    await expect(water).toBeVisible();
    await expect(water.getByTestId('habit-link')).toHaveAttribute('href', '#/page/habits/water');
    await expect(water.locator('canvas')).toBeVisible();
    await expect.poll(() => drawn(page, 'water')).toMatchObject({
        datasets: [{ type: 'bar' }, { type: 'line' }],
    });
    const chart = await drawn(page, 'water');
    expect(chart.labels.at(-1)).toBe('2026-12-09');
    expect(chart.datasets[0].data.at(-1)).toBe(750);
    expect(chart.datasets[0].data.slice(0, -1).every(value => value === 0)).toBe(true);
    expect(new Set(chart.datasets[1].data)).toEqual(new Set([2000]));
    await expect(water).toHaveAttribute('data-goal', '2000');
    expect(JSON.parse(await water.getAttribute('data-values')).at(-1)).toBe(750);

    await water.getByTestId('habit-link').click();
    await expect(page.getByTestId('page-title')).toHaveText('habits/water');
});

test('the day, week and month toggle redraws the chart', async ({ page }) => {
    await start(page);
    await seedPage(page, 'habits/water', 'type:: quantified\nparams:: amount ml\ngoal:: 2000');
    await seedEntries(page, ['2026-12-09'], '= water 300');
    await page.evaluate(() => { location.hash = '#/habits'; });
    const water = card(page, 'water');
    await expect(water).toHaveAttribute('data-scale', 'day');
    await expect.poll(async () => (await drawn(page, 'water'))?.labels.length).toBe(14);

    await screen(page).getByTestId('scale-week').click();
    await expect(water).toHaveAttribute('data-scale', 'week');
    await expect.poll(async () => (await drawn(page, 'water'))?.labels.length).toBe(12);
    let chart = await drawn(page, 'water');
    expect(chart.labels.at(-1)).toBe('2026-12-07');
    expect(chart.datasets[0].data.at(-1)).toBe(100);
    expect(chart.datasets[1].data.length).toBe(12);
    await expect(screen(page).getByTestId('scale-week')).toHaveAttribute('aria-pressed', 'true');
    await expect(screen(page).getByTestId('scale-day')).toHaveAttribute('aria-pressed', 'false');

    await screen(page).getByTestId('scale-month').click();
    await expect(water).toHaveAttribute('data-scale', 'month');
    await expect.poll(async () => (await drawn(page, 'water'))?.labels.at(-1)).toBe('2026-12');
    chart = await drawn(page, 'water');
    expect(chart.labels).toHaveLength(12);
    expect(chart.datasets[0].data.at(-1)).toBeCloseTo(300 / 9);

    await screen(page).getByTestId('scale-day').click();
    await expect.poll(async () => (await drawn(page, 'water'))?.labels.length).toBe(14);
    expect((await drawn(page, 'water')).datasets[0].data.at(-1)).toBe(300);
});

test('each habit shows its current and best streak, and a habit without a goal has no goal line', async ({ page }) => {
    await start(page);
    await seedPage(page, 'habits/read', 'type:: boolean');
    await seedPage(page, 'habits/walk', 'type:: boolean');
    await seedEntries(page, ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08'], '= read');
    await seedEntries(page, ['2026-12-09'], '= walk');
    await page.evaluate(() => { location.hash = '#/habits'; });

    await expect(screen(page).getByTestId('habit-card')).toHaveCount(2);
    await expect(card(page, 'read').getByTestId('streak-current')).toHaveText('2');
    await expect(card(page, 'read').getByTestId('streak-best')).toHaveText('4');
    await expect(card(page, 'walk').getByTestId('streak-current')).toHaveText('1');
    await expect(card(page, 'walk').getByTestId('streak-best')).toHaveText('1');
    await expect.poll(() => drawn(page, 'read')).toMatchObject({ datasets: [{ type: 'bar' }] });
    expect((await drawn(page, 'read')).datasets).toHaveLength(1);
});

test('with no habit pages the screen says so', async ({ page }) => {
    await start(page);
    await page.evaluate(() => { location.hash = '#/habits'; });
    await expect(screen(page).getByTestId('no-habits')).toBeVisible();
    await expect(screen(page).getByTestId('habit-card')).toHaveCount(0);
});

test('at 390px the cards fit the screen without scrolling sideways', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await start(page);
    await seedPage(page, 'habits/water', 'type:: quantified\nparams:: amount ml\ngoal:: 2000');
    await seedEntries(page, ['2026-12-09'], '= water 750');
    await page.evaluate(() => { location.hash = '#/habits'; });
    await expect.poll(() => drawn(page, 'water')).not.toBeNull();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const box = await card(page, 'water').locator('canvas').boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.width).toBeGreaterThan(250);
});

test('Chart.js loads from the precache while offline', async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.setFixedTime(TODAY);
    await loadControlled(page);
    await seedPage(page, 'habits/water', 'type:: quantified\nparams:: amount ml\ngoal:: 2000');
    await seedEntries(page, ['2026-12-09'], '= water 750');
    await context.setOffline(true);
    await page.goto('/#/habits');
    await page.reload();
    await expect.poll(() => drawn(page, 'water')).toMatchObject({ datasets: [{ type: 'bar' }, { type: 'line' }] });
    expect((await drawn(page, 'water')).datasets[0].data.at(-1)).toBe(750);
});
