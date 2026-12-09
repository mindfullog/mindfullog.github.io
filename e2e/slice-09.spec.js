import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { unzipSync, strFromU8 } from '../vendor/fflate.esm.js';
import { seedDay, storedTexts, day } from './helpers.js';

// Wednesday 2026-12-09.
const TODAY = new Date(2026, 11, 9, 10, 0);
const TITLE = '2026-12-09';

const seedChild = (page, id, parentId, order, text) => page.evaluate(async ([id, parentId, order, text]) => {
    const { putRecord } = await import('/src/store.js');
    await putRecord({ id, type: 'block', hlc: '0000000003000-0000-seed', base: null, deleted: false, data: { pageId: 'page:2026-12-09', parentId, order, text, createdAt: '2026-12-09T09:00:00.000Z' } });
}, [id, parentId, order, text]);

const calendar = page => page.getByTestId('calendar-screen');
const routines = page => page.getByTestId('routines').filter({ visible: true });

test('slice 09 demo: recurring task, recurring events and routines in the calendar, routine checklist, export', async ({ page }) => {
    const problems = [];
    page.on('console', msg => { if (msg.type() === 'error') problems.push(msg.text()); });
    page.on('pageerror', err => problems.push(err.stack));
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await seedDay(page, TITLE, ['. every 1w weekly review', 'o every month 14 rent', 'o every day 07:00 walk'], 1000);
    await seedChild(page, 'sub-1', `B${TITLE}-0`, 'n', '. inbox zero');
    await seedChild(page, 'sub-2', `B${TITLE}-0`, 't', '. plan week');
    await page.reload();

    // 1. Completing the weekly review creates next week's occurrence with its sub-tasks open; one undo takes it all back.
    const today = day(page, TITLE);
    const complete = async () => {
        await today.getByTestId('block').filter({ hasText: 'weekly review' }).first().locator('.block-view').click();
        await page.keyboard.press('Control+Enter');
    };
    await complete();
    const done = ['. every 1w 2026-12-16 weekly review', '. inbox zero', '. inbox zero', '. plan week', '. plan week', 'o every day 07:00 walk', 'o every month 14 rent', 'x every 1w weekly review'];
    await expect.poll(() => storedTexts(page, TITLE)).toEqual(done);
    const next = today.getByTestId('block').filter({ hasText: '2026-12-16' });
    await expect(next).toHaveAttribute('data-depth', '0');
    await expect(today.getByTestId('block').filter({ hasText: 'inbox zero' })).toHaveCount(2);
    await page.keyboard.press('Control+z');
    await expect.poll(() => storedTexts(page, TITLE)).toEqual(['. every 1w weekly review', '. inbox zero', '. plan week', 'o every day 07:00 walk', 'o every month 14 rent']);
    // Undo puts focus back on the reopened task.
    await expect(page.locator('textarea')).toHaveValue('. every 1w weekly review');
    await page.keyboard.press('Control+Enter');
    await expect.poll(() => storedTexts(page, TITLE)).toEqual(done);
    await page.keyboard.press('Escape');

    // 2. The month view shows rent on the 14th of each month; the week view shows the walk at 07:00 each day from today.
    await page.evaluate(() => { location.hash = '#/calendar'; });
    await calendar(page).getByRole('button', { name: 'Month', exact: true }).click();
    await expect(calendar(page).locator('.fc-daygrid-day[data-date="2026-12-14"] .fc-event', { hasText: 'rent' })).toBeVisible();
    await calendar(page).getByRole('button', { name: 'next' }).click();
    await expect(calendar(page).locator('.fc-daygrid-day[data-date="2027-01-14"] .fc-event', { hasText: 'rent' })).toBeVisible();
    await calendar(page).getByRole('button', { name: 'Today', exact: true }).click();
    await calendar(page).getByRole('button', { name: 'Week', exact: true }).click();
    const walks = calendar(page).locator('.fc-timegrid-event', { hasText: 'walk' });
    await expect(walks).toHaveCount(4);
    await expect(walks.first()).toContainText('07:00');
    const slot = await calendar(page).locator('.fc-timegrid-slot-lane[data-time="07:00:00"]').boundingBox();
    const box = await walks.first().boundingBox();
    expect(Math.abs(box.y - slot.y)).toBeLessThan(4);

    // 3. The walk is in today's routines; a tick survives a reload.
    await page.evaluate(() => { location.hash = ''; });
    await expect(routines(page).getByTestId('routine')).toHaveText([/07:00\s*walk/]);
    await routines(page).getByRole('checkbox').check();
    await expect.poll(() => page.evaluate(async () => {
        const { getRecord } = await import('/src/store.js');
        return (await getRecord('routine-check:B2026-12-09-2:2026-12-09'))?.deleted;
    })).toBe(false);
    await page.reload();
    await expect(routines(page).getByRole('checkbox')).toBeChecked();

    // 4. The export holds the check under meta/routine-checks/.
    await page.goto('/#/settings');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export').click()]);
    const files = Object.fromEntries(Object.entries(unzipSync(new Uint8Array(await readFile(await download.path())))).map(([path, data]) => [path, strFromU8(data)]));
    expect(JSON.parse(files['meta/routine-checks/2026-12.json']).map(check => check.id)).toEqual(['routine-check:B2026-12-09-2:2026-12-09']);

    // Tomorrow the routine is unticked again.
    await page.clock.setFixedTime(new Date(2026, 11, 10, 8, 0));
    await page.goto('/');
    await expect(routines(page).getByTestId('routine')).toHaveText([/07:00\s*walk/]);
    await expect(routines(page).getByRole('checkbox')).not.toBeChecked();
    expect(problems).toEqual([]);
});
