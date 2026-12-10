import { test, expect } from '@playwright/test';
import { storedTexts } from './helpers.js';

// Wednesday 2026-12-09, so "fri" is 2026-12-11.
const TODAY = new Date(2026, 11, 9, 10, 0);

const navLink = (page, name) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name });
const calendar = page => page.getByTestId('calendar-screen');
const title = page => calendar(page).locator('.fc-toolbar-title');
const chips = page => page.locator('.date-chip');
const group = (page, name) => page.locator(`[data-testid=task-group][data-group=${name}]`);
const goTo = (page, hash) => page.evaluate(hash => { location.hash = hash; }, hash);
// Back on today's page, with the caret in a new block after the last one.
async function appendBlock(page) {
    await goTo(page, '#/');
    const last = page.locator('[data-testid=day][data-title="2026-12-09"]').getByTestId('block').last();
    await last.locator('.block-view, textarea').click();
    const field = page.locator('textarea:focus');
    await expect(field).toHaveCount(1);
    await page.keyboard.press('Control+End');
    if ((await field.inputValue()) !== '') await page.keyboard.press('Enter');
}
const blockOn = (page, text) => page.evaluate(async text => {
    const { blocksOfPage } = await import('/src/store.js');
    return (await blocksOfPage('page:2026-12-09')).find(block => block.data.text === text)?.data;
}, text);

test('slice 06 demo: dated chip, Scheduled here, Calendar week and month, chip removal, upcoming and overdue tasks, phone day view', async ({ page }) => {
    const problems = [];
    page.on('console', msg => { if (msg.type() === 'error') problems.push(msg.text()); });
    page.on('pageerror', err => problems.push(err.stack));
    const projectSize = page.viewportSize();
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();

    // 1. A chip shows the date of next Friday, and the block stays on today's page.
    await page.keyboard.type('o fri 14:30 dentist');
    await page.keyboard.press('Enter');
    await expect(chips(page)).toHaveText('2026-12-11 14:30');
    await expect.poll(() => storedTexts(page, '2026-12-09')).toEqual(['o fri 14:30 dentist']);
    await expect(page.locator('[data-testid=day]')).toHaveAttribute('data-title', '2026-12-09');

    // 2. Friday's page lists it under Scheduled here, and it can be edited there.
    await goTo(page, '#/journal/2026-12-11');
    const scheduled = page.getByTestId('scheduled').filter({ visible: true });
    await expect(page.getByRole('heading', { name: 'Scheduled here' }).filter({ visible: true })).toBeVisible();
    await expect(scheduled).toHaveCount(1);
    await expect(scheduled).toContainText('dentist');
    await scheduled.locator('.block-view').click();
    await expect(scheduled.locator('textarea')).toHaveValue('o fri 14:30 dentist');
    await page.keyboard.press('End');
    await page.keyboard.type(' with Dr Rao');
    await expect.poll(() => storedTexts(page, '2026-12-09')).toEqual(['o fri 14:30 dentist with Dr Rao']);
    await page.keyboard.press('Escape');

    // 3. The week view has the dentist in the 14:30 slot on Friday, and an untimed event in the all-day row.
    await appendBlock(page);
    await page.keyboard.type('o 2026 Dec 11 school fair');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedTexts(page, '2026-12-09')).toContain('o 2026 Dec 11 school fair');
    await page.setViewportSize({ width: 1280, height: 800 });
    await navLink(page, 'Calendar').click();
    await expect(page).toHaveURL(/#\/calendar$/);
    await expect(calendar(page).locator('.fc-timeGridWeek-view')).toBeVisible();
    await expect(title(page)).toHaveText('Dec 6 – 12, 2026');
    const timed = calendar(page).locator('.fc-timegrid-event', { hasText: 'dentist' });
    await expect(timed).toBeVisible();
    await expect(timed).toContainText('14:30');
    const event = await timed.boundingBox();
    const slot = await calendar(page).locator('.fc-timegrid-slot-lane[data-time="14:30:00"]').boundingBox();
    expect(Math.abs(event.y - slot.y)).toBeLessThan(3);
    const column = await calendar(page).locator('.fc-col-header-cell[data-date="2026-12-11"]').boundingBox();
    expect(event.x).toBeGreaterThanOrEqual(column.x - 1);
    expect(event.x + event.width).toBeLessThanOrEqual(column.x + column.width + 1);
    const allDay = calendar(page).locator('.fc-daygrid-body .fc-event', { hasText: 'school fair' });
    await expect(allDay).toBeVisible();
    await expect(calendar(page).locator('.fc-timegrid-event', { hasText: 'school fair' })).toHaveCount(0);

    // 4. In the month view a day with 5 events says "+N more".
    await appendBlock(page);
    for (const [index, text] of ['o 2026 Dec 11 one', 'o 2026 Dec 11 two', 'o 2026 Dec 11 three'].entries()) {
        if (index > 0) await page.keyboard.press('Enter');
        await page.keyboard.type(text);
    }
    await page.keyboard.press('Enter');
    await expect.poll(() => storedTexts(page, '2026-12-09')).toContain('o 2026 Dec 11 three');
    await navLink(page, 'Calendar').click();
    await calendar(page).getByRole('button', { name: 'Month', exact: true }).click();
    await expect(title(page)).toHaveText('December 2026');
    const cell = calendar(page).locator('.fc-daygrid-day[data-date="2026-12-11"]');
    await expect(cell.locator('.fc-daygrid-event:visible')).toHaveCount(3);
    await expect(cell.locator('.fc-daygrid-more-link')).toHaveText('+2 more');

    await cell.locator('.fc-daygrid-event:visible').first().click();
    await calendar(page).getByTestId('event-editor').getByRole('link', { name: 'Open page' }).click();
    await expect(page).toHaveURL(/#\/journal\/2026-12-11$/);
    await expect(page.getByTestId('page-title')).toHaveText('2026-12-11');
    await expect(page.getByTestId('scheduled').filter({ visible: true })).toHaveCount(5);

    // 5. "march planning" gets a chip from chrono; removing it leaves the block undated, also after a reload.
    await page.setViewportSize(projectSize);
    await appendBlock(page);
    await page.keyboard.type('. march planning');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedTexts(page, '2026-12-09')).toContain('. march planning');
    const march = page.getByTestId('block').filter({ hasText: 'planning' });
    await expect(march.locator('.date-chip')).toHaveText('2027-03');
    await march.locator('.date-chip').click();
    await page.getByRole('button', { name: 'Remove date' }).click();
    await expect(march.locator('.date-chip')).toHaveCount(0);
    await expect(march.locator('.block-view')).toHaveText('march planning');
    await expect.poll(async () => (await blockOn(page, '. march planning'))?.dateOverride).toBe(false);
    await page.reload();
    await expect(page.getByTestId('block').filter({ hasText: 'planning' }).locator('.block-view')).toHaveText('march planning');
    await expect(page.getByTestId('block').filter({ hasText: 'planning' }).locator('.date-chip')).toHaveCount(0);

    // 6. "2027 Mar 14 renew passport" is under upcoming on the Tasks screen.
    await appendBlock(page);
    await page.keyboard.type('. 2027 Mar 14 renew passport');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedTexts(page, '2026-12-09')).toContain('. 2027 Mar 14 renew passport');

    // 7. With the fixed system date, an overdue task is under overdue.
    await page.keyboard.type('. 2026-12-01 pay rent');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedTexts(page, '2026-12-09')).toContain('. 2026-12-01 pay rent');
    await navLink(page, 'Tasks').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tasks');
    await expect(group(page, 'upcoming').getByTestId('task').locator('.block-view')).toHaveText(['2027-03-14renew passport']);
    await expect(group(page, 'overdue').getByTestId('task').locator('.block-view')).toHaveText(['2026-12-01pay rent']);
    await expect(group(page, 'undated').getByTestId('task').filter({ hasText: 'march planning' }).locator('.block-view')).toHaveText(['march planning']);

    // 8. At 390px wide the Calendar opens in day view.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await navLink(page, 'Calendar').click();
    await expect(calendar(page).locator('.fc-timeGridDay-view')).toBeVisible();
    await expect(title(page)).toHaveText('December 9, 2026');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    expect(problems).toEqual([]);
});
