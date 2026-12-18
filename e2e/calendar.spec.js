import { test, expect } from './fixtures.js';
import { loadControlled } from './helpers.js';

// Wednesday 2026-12-09, so "fri" is 2026-12-11.
const TODAY = new Date(2026, 11, 9, 10, 0);

const nav = page => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Calendar' });
const screen = page => page.getByTestId('calendar-screen');
const view = (page, name) => page.getByRole('button', { name, exact: true });

async function start(page, size = { width: 1280, height: 800 }) {
    await page.setViewportSize(size);
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
}

async function typeBlocks(page, texts) {
    for (const [index, text] of texts.entries()) {
        if (index > 0) await page.keyboard.press('Enter');
        await page.keyboard.type(text);
    }
    await page.keyboard.press('Enter');
}

test('a block dated with /date sits in the all-day row, and one scheduled with /schedule in its time slot or all day', async ({ page }) => {
    await start(page);
    await page.keyboard.type('. pay rent /date');
    await page.keyboard.press('Enter');
    await page.getByTestId('date-editor').getByLabel('Date', { exact: true }).fill('2026-12-10');
    await page.keyboard.press('Escape');
    await page.locator('textarea').first().press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('call bank /sch');
    await page.keyboard.press('Enter');
    await page.getByTestId('date-editor').getByLabel('Date', { exact: true }).fill('2026-12-11');
    await page.getByTestId('date-editor').getByLabel('Time').fill('14:30');
    await page.keyboard.press('Escape');
    await page.locator('textarea').last().press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('book tickets /sch');
    await page.keyboard.press('Enter');
    await page.getByTestId('date-editor').getByLabel('Date', { exact: true }).fill('2026-12-12');
    await page.keyboard.press('Escape');

    await nav(page).click();
    await expect(screen(page).locator('.fc-timeGridWeek-view')).toBeVisible();
    const allDay = screen(page).locator('.fc-daygrid-body');
    await expect(allDay.locator('.fc-event', { hasText: 'pay rent' })).toHaveClass(/cal-task/);
    await expect(allDay.locator('.fc-event', { hasText: 'book tickets' })).toHaveClass(/cal-scheduled/);
    const timed = screen(page).locator('.fc-timegrid-event', { hasText: 'call bank' });
    await expect(timed).toHaveClass(/cal-scheduled/);
    const box = await timed.boundingBox();
    const slot = await screen(page).locator('.fc-timegrid-slot-lane[data-time="14:30:00"]').boundingBox();
    expect(Math.abs(box.y - slot.y)).toBeLessThan(3);
});

test('a task typed with a day and a time shows in its slot, labelled as a task', async ({ page }) => {
    await start(page);
    await typeBlocks(page, ['o fri 14:30 dentist', '.  tomorrow 2pm call doctor']);
    await nav(page).click();
    const task = screen(page).locator('.fc-timegrid-event', { hasText: 'call doctor' });
    await expect(task).toHaveClass(/cal-task/);
    const title = task.locator('.fc-event-title');
    expect(await title.evaluate(el => getComputedStyle(el, '::before').content)).toBe('"Task"');
    const event = screen(page).locator('.fc-timegrid-event', { hasText: 'dentist' }).locator('.fc-event-title');
    expect(await event.evaluate(el => getComputedStyle(el, '::before').content)).toBe('"Event"');
    const box = await task.boundingBox();
    const slot = await screen(page).locator('.fc-timegrid-col[data-date="2026-12-10"]').boundingBox();
    const two = await screen(page).locator('.fc-timegrid-slot-lane[data-time="14:00:00"]').boundingBox();
    expect(Math.abs(box.y - two.y)).toBeLessThan(3);
    expect(box.x).toBeGreaterThanOrEqual(slot.x - 1);
});

test('the week view shows a timed event in its slot and an untimed one in the all-day row', async ({ page }) => {
    await start(page);
    await typeBlocks(page, ['o fri 14:30 dentist', 'o 2026 Dec 11 school fair']);
    await nav(page).click();
    await expect(page).toHaveURL(/#\/calendar$/);
    await expect(nav(page)).toHaveAttribute('aria-current', 'page');
    await expect(screen(page).locator('.fc-timeGridWeek-view')).toBeVisible();
    await expect(screen(page).locator('.fc-toolbar-title')).toHaveText('6 – 12 Dec 2026');

    const timed = screen(page).locator('.fc-timegrid-event', { hasText: 'dentist' });
    await expect(timed).toBeVisible();
    await expect(timed).toContainText('2:30');
    const event = await timed.boundingBox();
    const slot = await screen(page).locator('.fc-timegrid-slot-lane[data-time="14:30:00"]').boundingBox();
    expect(Math.abs(event.y - slot.y)).toBeLessThan(3);

    const allDay = screen(page).locator('.fc-daygrid-body .fc-event', { hasText: 'school fair' });
    await expect(allDay).toBeVisible();
    await expect(screen(page).locator('.fc-timegrid-event', { hasText: 'school fair' })).toHaveCount(0);
});

test('the toolbar has Today, previous and next, and a Day, Week and Month switcher', async ({ page }) => {
    await start(page);
    await page.goto('/#/calendar');
    await expect(screen(page).locator('.fc-toolbar-title')).toHaveText('6 – 12 Dec 2026');
    await screen(page).getByRole('button', { name: 'next' }).click();
    await expect(screen(page).locator('.fc-toolbar-title')).toHaveText('13 – 19 Dec 2026');
    await screen(page).getByRole('button', { name: 'Today' }).click();
    await expect(screen(page).locator('.fc-toolbar-title')).toHaveText('6 – 12 Dec 2026');
    await view(page, 'Month').click();
    await expect(screen(page).locator('.fc-dayGridMonth-view')).toBeVisible();
    await expect(screen(page).locator('.fc-toolbar-title')).toHaveText('December 2026');
    await view(page, 'Day').click();
    await expect(screen(page).locator('.fc-timeGridDay-view')).toBeVisible();
    await expect(screen(page).locator('.fc-toolbar-title')).toHaveText('9 December 2026');
});

test('the month view lists 3 events in a day and puts the rest under "+N more"', async ({ page }) => {
    await start(page);
    await typeBlocks(page, ['o one', 'o two', 'o three', 'o four', 'o five']);
    await nav(page).click();
    await view(page, 'Month').click();
    const cell = screen(page).locator('.fc-daygrid-day[data-date="2026-12-09"]');
    await expect(cell.locator('.fc-daygrid-event:visible')).toHaveCount(3);
    await expect(cell.locator('.fc-daygrid-more-link')).toHaveText('+2 more');
});

test('clicking an event opens its editor, whose Open page link goes to its day page', async ({ page }) => {
    await start(page);
    await typeBlocks(page, ['o standup']);
    await nav(page).click();
    await view(page, 'Month').click();
    await expect(screen(page).locator('.fc-col-header-cell-cushion')).toHaveText(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    await screen(page).locator('.fc-event', { hasText: 'standup' }).click();
    await expect(screen(page).getByRole('textbox', { name: 'Edit event' })).toHaveValue('o standup');
    await screen(page).getByRole('link', { name: 'Open page' }).click();
    await expect(page).toHaveURL(/#\/journal\/2026-12-09$/);
    await expect(screen(page)).toBeHidden();
});

test('at 390px wide the Calendar opens in day view', async ({ page }) => {
    await start(page, { width: 390, height: 844 });
    await typeBlocks(page, ['o 09:15 school run']);
    await nav(page).click();
    await expect(screen(page).locator('.fc-timeGridDay-view')).toBeVisible();
    await expect(screen(page).locator('.fc-toolbar-title')).toHaveText('9 December 2026');
    await expect(screen(page).locator('.fc-timegrid-event', { hasText: 'school run' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('the Calendar works offline after the first load', async ({ page, context }) => {
    await loadControlled(page);
    await context.setOffline(true);
    await page.goto('/#/calendar');
    await page.reload();
    await expect(screen(page).locator('.fc-view')).toBeVisible();
    await expect(screen(page).locator('.fc-toolbar-title')).toBeVisible();
});
