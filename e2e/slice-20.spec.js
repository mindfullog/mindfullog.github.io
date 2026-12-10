import { test, expect } from '@playwright/test';
import { seedDay, storedTexts } from './helpers.js';

// Monday 2027-03-15, so the week runs Sunday 14 to Saturday 20. The blocks are written on Sunday 2027-03-14, so "fri" is 2027-03-19.
const TODAY = new Date(2027, 2, 15, 8, 0);

const calendar = page => page.getByTestId('calendar-screen');
const goTo = (page, hash) => page.evaluate(hash => { location.hash = hash; }, hash);
const view = async (page, name) => {
    await goTo(page, '#/calendar');
    await calendar(page).getByRole('button', { name, exact: true }).click();
};
const chipOf = (page, name) => page.getByTestId('block').filter({ hasText: name, visible: true }).locator('.date-chip');

test('slice 20 demo: events with a start and an end', async ({ page }) => {
    const problems = [];
    page.on('pageerror', err => problems.push(err.stack));
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await seedDay(page, '2027-03-14', ['o fri 14:30-15:30 dentist', 'o 2027 Mar 14 - 2027 Mar 16 conference'], 1_700_000_000_000);

    // 1. The chip shows Friday 14:30–15:30.
    await goTo(page, '#/journal/2027-03-14');
    await expect(chipOf(page, 'dentist')).toHaveText('2027-03-19 14:30–15:30');
    await expect(chipOf(page, 'conference')).toHaveText('2027-03-14 – 2027-03-16');

    // 2. The day view draws the dentist from 14:30 to 15:30.
    await view(page, 'Week');
    await view(page, 'Day');
    for (let i = 0; i < 4; i++) await calendar(page).getByRole('button', { name: /next/i }).click();
    const dentist = calendar(page).locator('.fc-timegrid-event', { hasText: 'dentist' });
    await expect(dentist).toContainText(/2:30\s*(pm)?\s*[-–]\s*3:30/);

    // 3. The conference spans three days in the week and month views.
    // How many day columns the conference covers, measured in one pass so a re-render cannot come between the two.
    const spans = (selector, days) => page.evaluate(([selector, days]) => {
        const shown = list => [...document.querySelectorAll(list)].find(element => element.offsetWidth > 0);
        const event = [...document.querySelectorAll(selector)].find(element => element.offsetWidth > 0 && element.textContent.includes('conference'));
        const day = shown(days);
        return event && day ? event.offsetWidth / day.offsetWidth : 0;
    }, [selector, days]);
    await view(page, 'Week');
    await expect.poll(() => spans('.fc-daygrid-event', '.fc-timegrid-col[data-date="2027-03-14"]')).toBeGreaterThan(2.5);
    await view(page, 'Month');
    await expect.poll(() => spans('.fc-daygrid-event', '.fc-daygrid-day[data-date="2027-03-14"]')).toBeGreaterThan(2.5);

    // 4. Changing the end time in the chip moves the end on the calendar.
    await goTo(page, '#/journal/2027-03-14');
    await chipOf(page, 'dentist').click();
    await page.getByLabel('End time').filter({ visible: true }).fill('16:00');
    await expect.poll(() => storedTexts(page, '2027-03-14')).toContain('o 2027-03-19 14:30-16:00 dentist');
    await expect(chipOf(page, 'dentist')).toHaveText('2027-03-19 14:30–16:00');
    await view(page, 'Week');
    await expect(calendar(page).locator('.fc-timegrid-event', { hasText: 'dentist' })).toContainText(/2:30\s*(pm)?\s*[-–]\s*4:00/);

    // 5. An end before the start is refused with a message.
    await goTo(page, '#/journal/2027-03-14');
    await chipOf(page, 'dentist').click();
    await page.getByLabel('End time').filter({ visible: true }).fill('13:00');
    await expect(page.getByRole('status')).toContainText('The end must be after the start.');
    expect(await storedTexts(page, '2027-03-14')).toContain('o 2027-03-19 14:30-16:00 dentist');

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(problems).toEqual([]);
});
