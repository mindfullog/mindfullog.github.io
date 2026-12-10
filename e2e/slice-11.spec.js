import { test, expect } from '@playwright/test';
import { storedTexts } from './helpers.js';

// Wednesday 2026-12-09.
const TODAY = new Date(2026, 11, 9, 10, 0);
const TITLE = '2026-12-09';

const day = page => page.getByTestId('day').first();
const timer = page => day(page).getByTestId('timer');
const seconds = text => { const [m, s] = text.split(':').map(Number); return m * 60 + s; };

async function start(page) {
    const problems = [];
    page.on('console', msg => { if (msg.type() === 'error') problems.push(msg.text()); });
    page.on('pageerror', err => problems.push(err.stack));
    await page.clock.install({ time: TODAY });
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    return problems;
}

async function command(page, text) {
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
}

// Waits until the stored timer has the given phase; returns the stored blocks of today.
const storedTimers = page => page.evaluate(async title => {
    const { blocksOfPage } = await import('/src/store.js');
    return (await blocksOfPage(`page:${title}`)).filter(block => block.data.timer).map(block => block.data.timer);
}, TITLE);

test('slice 11 demo 1: "/pomo 1 write spec" runs a countdown inline while other blocks are written', async ({ page }) => {
    const problems = await start(page);
    await command(page, '/pomo 1 write spec');
    await expect(timer(page)).toHaveAttribute('data-kind', 'pomodoro');
    await expect(timer(page).getByTestId('timer-label')).toHaveText('write spec');
    await expect(timer(page).getByTestId('timer-remaining')).toHaveText('1:00');
    await expect(page.locator('textarea')).toBeFocused();

    await page.keyboard.type('another block');
    await page.clock.fastForward(10_000);
    await expect(timer(page).getByTestId('timer-remaining')).toHaveText('0:50');
    await expect(page.locator('textarea')).toHaveValue('another block');
    await expect.poll(() => storedTexts(page, TITLE)).toEqual(['Pomodoro: write spec', 'another block']);

    await timer(page).getByTestId('timer-pause').click();
    await page.clock.fastForward(30_000);
    await expect(timer(page).getByTestId('timer-remaining')).toHaveText('0:50');
    await timer(page).getByTestId('timer-resume').click();
    await page.clock.fastForward(5_000);
    await expect(timer(page).getByTestId('timer-remaining')).toHaveText('0:45');
    expect(problems).toEqual([]);
});

test('slice 11 demo 2: a reload in the middle of the countdown resumes with the right time left', async ({ page }) => {
    const problems = await start(page);
    await command(page, '/pomo 1 write spec');
    await expect(timer(page)).toBeVisible();
    await expect.poll(async () => (await storedTimers(page)).length).toBe(1);
    await page.clock.fastForward(20_000);
    await page.reload();
    await expect(timer(page).getByTestId('timer-label')).toHaveText('write spec');
    const left = seconds(await timer(page).getByTestId('timer-remaining').textContent());
    expect(left).toBeGreaterThanOrEqual(35);
    expect(left).toBeLessThanOrEqual(40);
    expect(problems).toEqual([]);
});

test('slice 11 demo 3: full screen opens and closes, and the timer keeps running', async ({ page }) => {
    const problems = await start(page);
    await command(page, '/med 5');
    await timer(page).getByTestId('timer-fullscreen').click();
    const overlay = page.getByTestId('timer-overlay');
    await expect(overlay).toBeVisible();
    await expect(overlay.getByTestId('timer-overlay-remaining')).toHaveText('5:00');
    await page.clock.fastForward(60_000);
    await expect(overlay.getByTestId('timer-overlay-remaining')).toHaveText('4:00');
    await overlay.getByTestId('timer-overlay-close').click();
    await expect(overlay).toHaveCount(0);
    await expect(timer(page).getByTestId('timer-remaining')).toHaveText('4:00');

    await timer(page).getByTestId('timer-fullscreen').click();
    await expect(overlay).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(overlay).toHaveCount(0);
    expect(problems).toEqual([]);
});

test('slice 11 demo 4: at the end of focus, confirming the intention writes both blocks and the dashboard counts 1', async ({ page }) => {
    const problems = await start(page);
    await page.evaluate(() => { location.hash = '#/page/habits/pomodoro'; });
    await page.getByTestId('page-screen').getByTestId('page-block').first().locator('.block-view').click();
    await page.keyboard.type('type:: quantified');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('params:: count');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('property-row')).toHaveCount(2);
    await page.evaluate(() => { location.hash = ''; });
    await day(page).getByTestId('block').first().click();

    await command(page, '/pomo 1 write spec');
    await expect(timer(page).getByTestId('timer-remaining')).toHaveText('1:00');
    await page.clock.fastForward(61_000);
    const intention = timer(page).getByTestId('timer-intention');
    await expect(intention).toHaveValue('write spec');
    await intention.fill('wrote the spec');
    await timer(page).getByTestId('timer-confirm').click();

    await expect.poll(() => storedTexts(page, TITLE)).toEqual(['= pomodoro 1', 'Pomodoro: write spec', 'Pomodoro: wrote the spec']);
    await expect(timer(page)).toHaveAttribute('data-phase', 'break');
    await expect(timer(page).getByTestId('timer-remaining')).toHaveText('5:00');

    await page.evaluate(() => { location.hash = '#/habits'; });
    const card = page.getByTestId('habits-screen').locator('[data-testid=habit-card][data-habit="pomodoro"]');
    await expect.poll(async () => JSON.parse(await card.getAttribute('data-values') ?? '[]').at(-1)).toBe(1);
    expect(problems).toEqual([]);
});

test('slice 11 demo 5: a second /pomo asks before the first is stopped', async ({ page }) => {
    const problems = await start(page);
    await command(page, '/pomo 1 first');
    await expect(timer(page)).toHaveCount(1);
    await command(page, '/pomo 1 second');
    const toast = page.locator('.toast');
    await expect(toast).toContainText('already running');
    await expect(timer(page)).toHaveCount(1);
    await expect(timer(page).getByTestId('timer-label')).toHaveText('first');

    await toast.getByRole('button', { name: 'Cancel' }).click();
    await expect(timer(page)).toHaveCount(1);
    await expect(timer(page).getByTestId('timer-label')).toHaveText('first');

    await day(page).getByTestId('block').filter({ hasText: '/pomo 1 second' }).locator('.block-view').click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await expect(toast).toContainText('already running');
    await toast.getByRole('button', { name: 'Stop it and start' }).click();
    await expect(timer(page)).toHaveCount(1);
    await expect(timer(page).getByTestId('timer-label')).toHaveText('second');
    await expect.poll(() => storedTexts(page, TITLE)).not.toContain('Pomodoro: first');

    await day(page).getByTestId('block').last().click();
    await command(page, '/med 1');
    await expect(timer(page)).toHaveCount(2);
    expect(problems).toEqual([]);
});

test('slice 11 demo 6: "/med 1" completes on its own and writes its two blocks', async ({ page }) => {
    const problems = await start(page);
    await command(page, '/med 1');
    await expect(timer(page)).toHaveAttribute('data-kind', 'meditation');
    await page.clock.fastForward(61_000);
    await expect(timer(page)).toHaveCount(0);
    await expect.poll(() => storedTexts(page, TITLE)).toEqual(['= meditate 1', 'Meditation']);
    await expect.poll(async () => (await storedTimers(page)).length).toBe(0);
    expect(problems).toEqual([]);
});

test('timer settings set the default minutes for /pomo and /med', async ({ page }) => {
    const problems = await start(page);
    await page.evaluate(() => { location.hash = '#/settings'; });
    await page.getByTestId('timer-setting-focus').fill('30');
    await page.getByTestId('timer-setting-focus').blur();
    await page.getByTestId('timer-setting-meditation').fill('7');
    await page.getByTestId('timer-setting-meditation').blur();
    await page.reload();
    await page.evaluate(() => { location.hash = '#/settings'; });
    await expect(page.getByTestId('timer-setting-focus')).toHaveValue('30');

    await page.evaluate(() => { location.hash = ''; });
    await day(page).getByTestId('block').first().click();
    await command(page, '/pomo');
    await expect(timer(page).getByTestId('timer-remaining')).toHaveText('30:00');
    await command(page, '/med');
    await expect(timer(page).nth(1).getByTestId('timer-remaining')).toHaveText('7:00');
    expect(problems).toEqual([]);
});

test('stop deletes the timer block', async ({ page }) => {
    const problems = await start(page);
    await command(page, '/pomo 1 write spec');
    await timer(page).getByTestId('timer-stop').click();
    await expect(timer(page)).toHaveCount(0);
    await expect.poll(() => storedTexts(page, TITLE)).not.toContain('Pomodoro: write spec');
    expect(problems).toEqual([]);
});

test('timers that ended while the app was closed: meditation is written once, focus asks for its intention', async ({ page }) => {
    const problems = await start(page);
    await command(page, '/med 1');
    await command(page, '/pomo 1 write spec');
    await expect(timer(page)).toHaveCount(2);
    await expect.poll(async () => (await storedTimers(page)).length).toBe(2);
    await page.evaluate(() => { location.hash = '#/settings'; });
    await page.clock.fastForward(5 * 60_000);
    await page.evaluate(() => { location.hash = ''; });
    await page.reload();
    await expect(timer(page)).toHaveCount(1);
    await expect(timer(page).getByTestId('timer-intention')).toHaveValue('write spec');
    await expect.poll(() => storedTexts(page, TITLE)).toEqual(['= meditate 1', 'Meditation', 'Pomodoro: write spec']);
    expect(problems).toEqual([]);
});

test('full screen holds a screen Wake Lock and releases it on close', async ({ page }) => {
    await page.addInitScript(() => {
        window.wakeLog = [];
        Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async type => {
            window.wakeLog.push(`request:${type}`);
            const lock = { released: false, release: async () => { lock.released = true; window.wakeLog.push('release'); } };
            return lock;
        } } });
    });
    const problems = await start(page);
    await command(page, '/med 5');
    await timer(page).getByTestId('timer-fullscreen').click();
    await expect.poll(() => page.evaluate(() => window.wakeLog)).toEqual(['request:screen']);
    await page.getByTestId('timer-overlay-close').click();
    await expect.poll(() => page.evaluate(() => window.wakeLog)).toEqual(['request:screen', 'release']);
    expect(problems).toEqual([]);
});
