import { test, expect } from './fixtures.js';
import { day, storedTexts } from './helpers.js';

// Wednesday 2026-12-09.
const TODAY = new Date(2026, 11, 9, 10, 0);

const picker = page => page.getByLabel('Open day').filter({ visible: true });

// Clicks the last block of the visible outline and types `text` into a new block after it, or into it if it is empty.
async function write(scope, page, text, testId = 'block') {
    await scope.getByTestId(testId).last().locator('.block-view, textarea').click();
    const field = page.locator('textarea:focus');
    await expect(field).toHaveCount(1);
    if ((await field.inputValue()) !== '') {
        await page.keyboard.press('Control+End');
        await page.keyboard.press('Enter');
    }
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
}

test('slice 18 demo: pick a past day, a future day, schedule with /date, back to today', async ({ page }, testInfo) => {
    const problems = [];
    page.on('pageerror', err => problems.push(err.stack));
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();

    // 1. A past day with no page opens in the Journal; a block written there stays on that day after a reload.
    await picker(page).fill('2026-11-29');
    await expect(page).toHaveURL(/#\/journal\/2026-11-29$/);
    await expect(day(page, '2026-11-29')).toBeVisible();
    await write(day(page, '2026-11-29'), page, 'walked by the river');
    await expect.poll(() => storedTexts(page, '2026-11-29')).toContain('walked by the river');
    await page.reload();
    await expect(day(page, '2026-11-29').getByTestId('block').filter({ hasText: 'walked by the river' })).toBeVisible();
    await expect(picker(page)).toHaveValue('2026-11-29');

    // 2. A day 3 months ahead opens as its page; an event written there is on that page and on the calendar.
    await picker(page).fill('2027-03-09');
    await expect(page.getByTestId('page-title')).toHaveText("9 Mar '27 Tue");
    await write(page.getByTestId('page-screen'), page, 'o quarterly review', 'page-block');
    await expect.poll(() => storedTexts(page, '2027-03-09')).toContain('o quarterly review');
    if (testInfo.project.name === 'desktop') {
        await page.evaluate(() => { location.hash = '#/calendar'; });
        const calendar = page.getByTestId('calendar-screen');
        await calendar.locator('.fc-dayGridMonth-button').click();
        for (let i = 0; i < 3; i++) await calendar.locator('.fc-next-button').click();
        await expect(calendar.locator('.fc-toolbar-title')).toContainText('March 2027');
        await expect(calendar.getByText('quarterly review')).toBeVisible();
        await page.evaluate(() => { location.hash = '#/journal/2027-03-09'; });
    }

    // 4. "Today" goes back to the Journal with today at the top.
    await page.getByTestId('day-picker').filter({ visible: true }).getByRole('button', { name: 'Today' }).click();
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.locator('h1').filter({ visible: true })).toHaveText('9 Dec · Wed');

    // 3. `/date` opens the date editor; a day picked there schedules the block, which stays on today's page.
    await write(day(page, '2026-12-09'), page, 'o dentist /date');
    const editor = page.getByTestId('date-editor').filter({ visible: true });
    await editor.getByLabel('Date', { exact: true }).fill('2027-01-15');
    await expect.poll(() => storedTexts(page, '2026-12-09')).toContain('o 2027-01-15 dentist');
    await picker(page).fill('2027-01-15');
    await expect(page.getByTestId('scheduled').filter({ visible: true })).toContainText('dentist');

    expect(problems).toEqual([]);
});
