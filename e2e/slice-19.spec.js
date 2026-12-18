import { test, expect } from './fixtures.js';
import { seedDay, storedTexts } from './helpers.js';

// Monday 2026-12-07, so Wednesday is 2026-12-09 and the week runs Sunday 6 to Saturday 12. The dentist is written on
// Tuesday 2026-12-08, so its "fri" is 2026-12-11.
const TODAY = new Date(2026, 11, 7, 8, 0);

const calendar = page => page.getByTestId('calendar-screen');
const editor = page => calendar(page).getByTestId('event-editor');
const goTo = (page, hash) => page.evaluate(hash => { location.hash = hash; }, hash);

// A drag from `point` to `to`: the mouse on desktop, and on a phone a touch held long enough for FullCalendar to take it
// as a drag rather than a scroll.
async function drag(page, point, to, isMobile) {
    if (!isMobile) {
        await page.mouse.move(point.x, point.y);
        await page.mouse.down();
        await page.mouse.move(to.x, to.y - 5, { steps: 15 });
        await page.mouse.move(to.x, to.y, { steps: 5 });
        await page.mouse.up();
        return;
    }
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, { x, y }) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await touch('touchStart', point);
    await page.waitForTimeout(1200);
    for (let i = 1; i <= 20; i++) await touch('touchMove', { x: point.x + ((to.x - point.x) * i) / 20, y: point.y + ((to.y - point.y) * i) / 20 });
    await touch('touchEnd', to);
}

// The middle of the slot at `time` (HH:MM) in the column of `date`, in the time grid on screen.
async function slotPoint(page, date, time) {
    const column = await calendar(page).locator(`.fc-timegrid-col[data-date="${date}"]`).boundingBox();
    const slot = calendar(page).locator(`.fc-timegrid-slot-lane[data-time="${time}:00"]`);
    await slot.evaluate(element => element.scrollIntoView({ block: 'center' }));
    const row = await slot.boundingBox();
    return { x: column.x + column.width / 2, y: row.y + row.height / 2 };
}

test('slice 19 demo: create, edit and drag events on the calendar', async ({ page }, testInfo) => {
    const { isMobile } = testInfo.project.use;
    const problems = [];
    page.on('pageerror', err => problems.push(err.stack));
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await seedDay(page, '2026-12-08', ['o fri 14:30 dentist'], 1_700_000_000_000);
    await goTo(page, '#/calendar');
    await calendar(page).getByRole('button', { name: 'Week', exact: true }).click();
    await expect(calendar(page).locator('.fc-timeGridWeek-view')).toBeVisible();

    // 1. An empty slot creates an event on today's page, scheduled on Wednesday.
    const ten = await slotPoint(page, '2026-12-09', '10:00');
    await (isMobile ? page.touchscreen.tap(ten.x, ten.y) : page.mouse.click(ten.x, ten.y));
    await expect(editor(page)).toBeVisible();
    await page.keyboard.type('standup');
    await page.keyboard.press('Enter');
    await expect(editor(page)).toBeHidden();
    await expect.poll(() => storedTexts(page, '2026-12-07')).toEqual(['o 2026-12-09 10:00 standup']);
    const standup = calendar(page).locator('.fc-timegrid-col[data-date="2026-12-09"] .fc-timegrid-event', { hasText: 'standup' });
    await expect(standup).toBeVisible();
    await goTo(page, '#/journal/2026-12-09');
    await expect(page.getByTestId('scheduled').filter({ visible: true })).toContainText('standup');

    // 2. Clicking the event edits its block's text in place; Escape leaves it as it was.
    await goTo(page, '#/calendar');
    await standup.click();
    const field = editor(page).getByRole('textbox');
    await expect(field).toHaveValue('o 2026-12-09 10:00 standup');
    await field.fill('o 2026-12-09 10:00 team standup');
    await page.keyboard.press('Escape');
    await expect(editor(page)).toBeHidden();
    await standup.click();
    await field.fill('o 2026-12-09 10:00 team standup');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedTexts(page, '2026-12-07')).toEqual(['o 2026-12-09 10:00 team standup']);
    await expect(standup).toContainText('team standup');

    // 3. Dragging the dentist from Friday 14:30 to Thursday 09:00 rewrites the block's date and time.
    const dentist = calendar(page).locator('.fc-timegrid-event', { hasText: 'dentist' });
    const nine = await slotPoint(page, '2026-12-10', '09:00');
    const from = await dentist.boundingBox();
    await drag(page, { x: from.x + from.width / 2, y: from.y + 5 }, nine, isMobile);
    await expect.poll(() => storedTexts(page, '2026-12-08')).toEqual(['o 2026-12-10 09:00 dentist']);
    await expect(calendar(page).locator('.fc-timegrid-col[data-date="2026-12-10"] .fc-timegrid-event', { hasText: 'dentist' })).toContainText('9:00');
    await goTo(page, '#/journal/2026-12-08');
    await expect(page.locator('.date-chip').filter({ visible: true })).toHaveText('10 Dec 09:00');

    // 4. A reload keeps the changes.
    await page.reload();
    await goTo(page, '#/calendar');
    await calendar(page).getByRole('button', { name: 'Week', exact: true }).click();
    await expect(calendar(page).locator('.fc-timegrid-col[data-date="2026-12-09"] .fc-timegrid-event', { hasText: 'team standup' })).toBeVisible();
    await expect(calendar(page).locator('.fc-timegrid-col[data-date="2026-12-10"] .fc-timegrid-event', { hasText: 'dentist' })).toBeVisible();

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(problems).toEqual([]);
});

test('a recurring event cannot be dragged', async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 9, 8, 0));
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await seedDay(page, '2026-12-07', ['o every day 07:00 walk'], 1_700_000_000_000);
    await goTo(page, '#/calendar');
    const walk = calendar(page).locator('.fc-timegrid-event', { hasText: 'walk' });
    await expect(walk).not.toHaveCount(0);
    expect(await walk.evaluateAll(events => events.some(event => event.classList.contains('fc-event-draggable')))).toBe(false);
});

test('dragging an event to a month day moves its day, keeps its time and drops its date override', async ({ page }, testInfo) => {
    test.skip(testInfo.project.use.isMobile, 'The phone demo covers dragging by touch.');
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await seedDay(page, '2026-12-08', ['o fri 14:30 dentist'], 1_700_000_000_000);
    await page.evaluate(async () => {
        const { getRecord, putRecord } = await import('/src/store.js');
        const block = await getRecord('B2026-12-08-0');
        await putRecord({ ...block, hlc: '1700000000005-0000-seed', base: block.hlc, data: { ...block.data, dateOverride: '2026-12-14' } });
    });
    await goTo(page, '#/calendar');
    await calendar(page).getByRole('button', { name: 'Month', exact: true }).click();
    const dentist = calendar(page).locator('.fc-daygrid-day[data-date="2026-12-14"] .fc-event', { hasText: 'dentist' });
    await expect(dentist).toBeVisible();
    // FullCalendar re-renders events after the switch to Month, so the box of the element just seen can be null for a moment.
    let from;
    await expect.poll(async () => (from = await dentist.boundingBox())).not.toBeNull();
    const to = await calendar(page).locator('.fc-daygrid-day[data-date="2026-12-17"]').boundingBox();
    await drag(page, { x: from.x + from.width / 2, y: from.y + from.height / 2 }, { x: to.x + to.width / 2, y: to.y + to.height / 2 }, false);
    await expect.poll(() => storedTexts(page, '2026-12-08')).toEqual(['o 2026-12-17 14:30 dentist']);
    expect(await page.evaluate(async () => 'dateOverride' in (await (await import('/src/store.js')).getRecord('B2026-12-08-0')).data)).toBe(false);
});
