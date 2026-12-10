import { test, expect } from '@playwright/test';
import { storedTexts } from './helpers.js';

// Wednesday 2026-12-09.
const TODAY = new Date(2026, 11, 9, 10, 0);
const TITLE = '2026-12-09';

const screen = page => page.getByTestId('habits-screen');
const card = (page, name) => screen(page).locator(`[data-testid=habit-card][data-habit="${name}"]`);
const navLink = page => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Habits' });
const chips = page => page.getByTestId('habit-chips').filter({ visible: true });
const chip = (page, name) => page.getByTestId('habit-chip').filter({ hasText: new RegExp(`^${name}$`) });

async function start(page) {
    const problems = [];
    page.on('console', msg => { if (msg.type() === 'error') problems.push(msg.text()); });
    page.on('pageerror', err => problems.push(err.stack));
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    return problems;
}

// Opens habits/<name> and writes its properties into the first block, the way a person creates a habit page.
async function createHabit(page, name, properties) {
    await page.evaluate(name => { location.hash = `#/page/habits/${name}`; }, name);
    await expect(page.getByTestId('page-title')).toHaveText(`habits/${name}`);
    await page.getByTestId('page-screen').getByTestId('page-block').first().locator('.block-view').click();
    for (const [index, line] of properties.entries()) {
        if (index > 0) await page.keyboard.press('Shift+Enter');
        await page.keyboard.type(line);
    }
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('property-row')).toHaveCount(properties.length);
}

// Goes back to today and types one block per line.
async function logToday(page, lines) {
    await page.evaluate(() => { location.hash = ''; });
    await page.getByTestId('day').first().getByTestId('block').first().click();
    for (const [index, line] of lines.entries()) {
        if (index > 0) await page.keyboard.press('Enter');
        await page.keyboard.type(line);
    }
    await page.keyboard.press('Enter');
}

const drawn = (page, name) => card(page, name).locator('canvas').evaluate(element => {
    const chart = window.Chart.getChart(element);
    return chart && { labels: chart.data.labels, datasets: chart.data.datasets.map(set => ({ type: set.type, data: set.data })) };
});

test('slice 10 demo 1: habits/water is a quantified habit with a unit and a goal', async ({ page }) => {
    const problems = await start(page);
    await createHabit(page, 'water', ['type:: quantified', 'params:: amount ml', 'goal:: 2000']);
    const rows = page.getByTestId('property-row');
    await expect(rows.nth(0)).toHaveText(/type\s*quantified/);
    await expect(rows.nth(1)).toHaveText(/params\s*amount ml/);
    await expect(rows.nth(2)).toHaveText(/goal\s*2000/);
    await expect.poll(() => page.evaluate(async () => {
        const { blocksOfPage } = await import('/src/store.js');
        return (await blocksOfPage('page:habits/water')).map(block => block.data.text);
    })).toEqual(['type:: quantified\nparams:: amount ml\ngoal:: 2000']);

    await page.evaluate(() => { location.hash = '#/habits'; });
    await expect(card(page, 'water')).toHaveAttribute('data-goal', '2000');
    expect(problems).toEqual([]);
});

test('slice 10 demo 2: three "= water 250" entries show 750 for the day and the goal line on the dashboard', async ({ page }) => {
    const problems = await start(page);
    await createHabit(page, 'water', ['type:: quantified', 'params:: amount ml', 'goal:: 2000']);
    await logToday(page, ['= water 250', '= water 250', '= water 250']);
    await expect(page.getByTestId('habit-entry')).toHaveText(['water 250 ml', 'water 250 ml', 'water 250 ml']);
    await expect(page.getByTestId('habit-warning')).toHaveCount(0);

    await navLink(page).click();
    await expect(page).toHaveURL(/#\/habits$/);
    const water = card(page, 'water');
    await expect(water).toBeVisible();
    await expect.poll(() => drawn(page, 'water')).toMatchObject({ datasets: [{ type: 'bar' }, { type: 'line' }] });
    const chart = await drawn(page, 'water');
    expect(chart.labels.at(-1)).toBe('09/12/2026');
    expect(chart.datasets[0].data.at(-1)).toBe(750);
    expect(new Set(chart.datasets[1].data)).toEqual(new Set([2000]));
    await expect(water).toHaveAttribute('data-goal', '2000');
    expect(JSON.parse(await water.getAttribute('data-values')).at(-1)).toBe(750);
    expect(problems).toEqual([]);
});

test('slice 10 demo 3: a boolean habit shows a chip in today\'s header, and a tap inserts "= read"', async ({ page }) => {
    const problems = await start(page);
    await createHabit(page, 'read', ['type:: boolean']);
    await page.evaluate(() => { location.hash = ''; });
    await expect(chips(page)).toBeVisible();
    await expect(page.getByTestId('habit-chip')).toHaveText(['read']);

    await chip(page, 'read').click();
    await expect.poll(() => storedTexts(page, TITLE)).toEqual(['= read']);
    await expect(page.getByTestId('habit-entry')).toHaveText(['read']);
    await expect(chips(page)).toHaveCount(0);
    expect(problems).toEqual([]);
});

test('slice 10 demo 4: "= workout 60x10" on a two-param habit charts a volume of 600', async ({ page }) => {
    const problems = await start(page);
    await createHabit(page, 'workout', ['type:: quantified', 'params:: weight kg, reps']);
    await logToday(page, ['= workout 60x10']);
    await expect(page.getByTestId('habit-entry')).toHaveText(['workout 60 kg × 10']);
    await expect(page.getByTestId('habit-warning')).toHaveCount(0);

    await navLink(page).click();
    const workout = card(page, 'workout');
    await expect(workout).toBeVisible();
    await expect.poll(() => drawn(page, 'workout')).toMatchObject({ datasets: [{ type: 'bar' }] });
    const chart = await drawn(page, 'workout');
    expect(chart.labels.at(-1)).toBe('09/12/2026');
    expect(chart.datasets[0].data.at(-1)).toBe(600);
    expect(JSON.parse(await workout.getAttribute('data-values')).at(-1)).toBe(600);
    expect(problems).toEqual([]);
});

test('slice 10 demo 5: "= unknownhabit" warns and offers Create habit', async ({ page }) => {
    const problems = await start(page);
    await page.keyboard.type('= unknownhabit');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('habit-warning')).toBeVisible();
    await expect(page.getByTestId('create-habit')).toBeVisible();

    await page.getByTestId('create-habit').click();
    await expect(page.getByTestId('habit-warning')).toHaveCount(0);
    await page.evaluate(() => { location.hash = '#/page/habits/unknownhabit'; });
    await expect(page.getByTestId('page-title')).toHaveText('habits/unknownhabit');
    expect(problems).toEqual([]);
});
