import { test, expect } from './fixtures.js';
import { seedDay } from './helpers.js';

// Wednesday 2026-12-09, so the review week runs Monday 7 to Sunday 13.
const TODAY = new Date(2026, 11, 9, 10, 0);

const notes = page => page.evaluate(() => window.__notes);

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
        window.__notes = [];
        window.Notification = class {
            static permission = 'granted';
            static requestPermission = async () => 'granted';
            constructor(title, options = {}) { window.__notes.push({ title, body: options.body }); }
        };
    });
});

async function start(page) {
    const problems = [];
    page.on('console', msg => { if (msg.type() === 'error' && !msg.text().startsWith('WebSocket connection to')) problems.push(msg.text()); });
    page.on('pageerror', err => problems.push(err.stack));
    await page.clock.install({ time: TODAY });
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    return problems;
}

async function runInPalette(page, text) {
    await page.keyboard.press('ControlOrMeta+k');
    await page.getByRole('dialog', { name: 'Search' }).getByRole('combobox').fill(text);
    await page.keyboard.press('Enter');
}

const putRecords = (page, records) => page.evaluate(async records => {
    const { putRecord } = await import('/src/store.js');
    for (const [i, record] of records.entries()) {
        await putRecord({ base: null, deleted: false, hlc: `${String(1_700_000_000_000 + i).padStart(13, '0')}-0000-seed`, ...record });
    }
}, records);

const journal = (title, blocks) => [
    { id: `page:${title}`, type: 'page', data: { title, kind: 'journal', createdAt: `${title}T09:00:00.000Z` } },
    ...blocks.map(([text, extra = {}], i) => ({ id: `B${title}-${i}`, type: 'block', data: { pageId: `page:${title}`, parentId: null, order: `a${'bcdefghij'[i]}`, text, createdAt: `${title}T09:00:00.000Z`, ...extra } })),
];

const named = (title, texts) => [
    { id: `page:${title}`, type: 'page', data: { title, kind: 'named', createdAt: '2026-12-01T09:00:00.000Z' } },
    ...texts.map((text, i) => ({ id: `B${title}-${i}`, type: 'block', data: { pageId: `page:${title}`, parentId: null, order: `a${'bcdefghij'[i]}`, text, createdAt: '2026-12-01T09:00:00.000Z' } })),
];

async function enableNotifications(page) {
    await page.evaluate(() => { location.hash = '#/settings'; });
    await page.getByTestId('notifications-toggle').check();
    await expect(page.getByTestId('notifications-denied')).toBeHidden();
    await expect.poll(() => page.evaluate(async () => (await (await import('/src/store.js')).getMeta('notifications'))?.enabled)).toBe(true);
}

test('slice 16 demo 1: /review week shows the counts for tasks done, habits and top tags', async ({ page }) => {
    const problems = await start(page);
    await putRecords(page, [
        ...named('habits/read', ['type:: boolean']),
        ...journal('2026-12-07', [['= read'], ['x write report #work', { stateAt: Date.UTC(2026, 11, 7, 12) }], ['x call bank #work', { stateAt: Date.UTC(2026, 11, 7, 13) }]]),
        ...journal('2026-12-08', [['= read'], ['x buy milk #home', { stateAt: Date.UTC(2026, 11, 8, 12) }], ['x last week', { stateAt: Date.UTC(2026, 10, 30, 12) }]]),
        ...journal('2026-12-09', [['= read'], ['. still open #work']]),
    ]);

    await runInPalette(page, '/review week');
    const overlay = page.getByTestId('review-overlay');
    await expect(overlay).toBeVisible();
    await expect(page.getByTestId('review-title')).toHaveText('Review week: 2026-12-07 to 2026-12-13');
    await expect(page.getByTestId('review-tasks-done')).toHaveText('3');
    const habit = page.getByTestId('review-habit');
    await expect(habit).toHaveCount(1);
    await expect(habit).toHaveAttribute('data-habit', 'read');
    await expect(habit.getByTestId('review-habit-days')).toHaveText('3/3 days');
    await expect(habit.getByTestId('review-habit-current')).toHaveText('3');
    const tags = page.getByTestId('review-tags').getByTestId('review-top-item');
    await expect(tags).toHaveCount(2);
    await expect(tags.nth(0)).toHaveText('#work 3');
    await expect(tags.nth(1)).toHaveText('#home 1');

    await page.keyboard.press('Escape');
    await expect(overlay).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(problems).toEqual([]);
});

test('slice 16 demo 2: /audit lists an orphan page and a link to an empty page', async ({ page }) => {
    const problems = await start(page);
    await putRecords(page, [
        ...named('Lonely', ['nobody links here']),
        ...journal('2026-12-08', [['see [[Ghost]] later']]),
    ]);

    await runInPalette(page, '/audit');
    await expect(page.getByTestId('audit-overlay')).toBeVisible();
    await expect(page.getByTestId('audit-orphan')).toHaveText(['Lonely']);
    const empty = page.getByTestId('audit-empty-link');
    await expect(empty).toHaveCount(1);
    await expect(empty).toContainText('Ghost');
    await expect(empty).toContainText('2026-12-08');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(problems).toEqual([]);
});

test('slice 16 demo 3: a one-minute /pomo raises a notification, and opening the app shows what is due today', async ({ page }) => {
    const problems = await start(page);
    await enableNotifications(page);
    await page.evaluate(() => { location.hash = ''; });
    await page.getByTestId('day').first().getByTestId('block').first().click();
    await page.keyboard.type('/pomo 1 write spec');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('timer-remaining')).toHaveText('1:00');
    expect(await notes(page)).toEqual([]);
    await page.clock.fastForward(61_000);
    await expect.poll(() => notes(page)).toEqual([{ title: 'Focus finished', body: 'Time to confirm your intention.' }]);

    await putRecords(page, journal('2026-12-08', [['. 2026-12-09 call bank']]));
    await page.evaluate(async () => (await import('/src/store.js')).setMeta('lastSummary', 0));
    await page.reload();
    await expect.poll(() => notes(page)).toContainEqual({ title: '1 task due today', body: 'call bank' });
    expect(problems).toEqual([]);
});

test('slice 16 demo 4: an event 10 minutes from now raises a notification', async ({ page }) => {
    const problems = await start(page);
    await enableNotifications(page);
    await expect(page.getByTestId('notify-lead-minutes')).toHaveValue('10');
    await seedDay(page, '2026-12-09', ['o 2026-12-09 10:20 standup'], 1_700_000_000_000);
    await page.evaluate(() => { location.hash = ''; });
    await page.getByTestId('day').first().getByTestId('block').first().click();

    await page.clock.fastForward(5 * 60_000);
    expect((await notes(page)).filter(note => note.title === 'standup')).toEqual([]);
    await page.clock.fastForward(5 * 60_000 + 1_000);
    await expect.poll(async () => (await notes(page)).filter(note => note.title === 'standup')).toEqual([{ title: 'standup', body: 'Starts at 10:20' }]);
    await page.clock.fastForward(60_000);
    expect((await notes(page)).filter(note => note.title === 'standup')).toHaveLength(1);
    expect(problems).toEqual([]);
});
