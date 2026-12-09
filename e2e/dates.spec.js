import { test, expect } from '@playwright/test';
import { storedTexts } from './helpers.js';

// Wednesday 2026-12-09, so "fri" is 2026-12-11.
const TODAY = new Date(2026, 11, 9, 10, 0);

test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
});

const chips = page => page.locator('.date-chip');

test('a date after the signifier shows as a chip with its time when the block loses focus, and the block stays on today', async ({ page }) => {
    await page.keyboard.type('o fri 14:30 dentist');
    await expect(chips(page)).toHaveCount(0);
    await page.keyboard.press('Enter');

    const block = page.getByTestId('block').first();
    await expect(chips(page)).toHaveText('2026-12-11 14:30');
    await expect(block.locator('.block-view')).toHaveText('2026-12-11 14:30dentist');
    await expect(block.getByTestId('glyph')).toBeVisible();
    await expect.poll(() => storedTexts(page, '2026-12-09')).toContain('o fri 14:30 dentist');
    await expect(page.locator('[data-testid=day]')).toHaveCount(1);
    await expect(page.locator('[data-testid=day]')).toHaveAttribute('data-title', '2026-12-09');

    await page.reload();
    await expect(chips(page)).toHaveText('2026-12-11 14:30');
    await expect(page.locator('[data-testid=day]').first().getByTestId('block').first().locator('.block-view')).toContainText('dentist');
});

test('focusing the block shows the raw text again, and text that is not at the date position gets no chip', async ({ page }) => {
    await page.keyboard.type('. 2027 Mar 14 renew passport');
    await page.keyboard.press('Enter');
    await page.keyboard.type('buy milk tomorrow');
    await page.keyboard.press('Enter');
    await expect(chips(page)).toHaveText('2027-03-14');

    await page.getByTestId('block').first().locator('.block-view').click();
    await expect(page.locator('textarea')).toHaveValue('. 2027 Mar 14 renew passport');
    await expect(chips(page)).toHaveCount(0);
});

const storedBlock = (page, title, text) => page.evaluate(async ([title, text]) => {
    const { blocksOfPage } = await import('/src/store.js');
    return (await blocksOfPage(`page:${title}`)).find(block => block.data.text === text)?.data;
}, [title, text]);

const view = page => page.getByTestId('block').first().locator('.block-view');

test('removing the chip leaves the block without a date, also after a reload', async ({ page }) => {
    await page.keyboard.type('. march planning');
    await page.keyboard.press('Enter');
    await expect(chips(page)).toHaveText('2027-03');

    await chips(page).click();
    await page.getByRole('button', { name: 'Remove date' }).click();
    await expect(chips(page)).toHaveCount(0);
    await expect(page.getByTestId('date-editor')).toHaveCount(0);
    await expect(view(page)).toHaveText('march planning');
    await expect.poll(async () => (await storedBlock(page, '2026-12-09', '. march planning'))?.dateOverride).toBe(false);

    await page.reload();
    await expect(chips(page)).toHaveCount(0);
    await expect(view(page)).toHaveText('march planning');
});

test('a corrected date shows in the chip, is one undo step, and survives a reload', async ({ page }) => {
    await page.keyboard.type('o fri 14:30 dentist');
    await page.keyboard.press('Enter');
    await expect(chips(page)).toHaveText('2026-12-11 14:30');

    await chips(page).click();
    await page.getByLabel('Date').fill('2026-12-18');
    await expect(chips(page)).toHaveText('2026-12-18 14:30');
    await expect(page.getByTestId('date-editor')).toHaveCount(0);
    await expect.poll(async () => (await storedBlock(page, '2026-12-09', 'o fri 14:30 dentist'))?.dateOverride).toBe('2026-12-18');

    await view(page).click();
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Enter');
    await expect(chips(page)).toHaveText('2026-12-11 14:30');
    await view(page).click();
    await page.keyboard.press('Control+Shift+z');
    await page.keyboard.press('Enter');
    await expect(chips(page)).toHaveText('2026-12-18 14:30');

    await expect.poll(async () => (await storedBlock(page, '2026-12-09', 'o fri 14:30 dentist'))?.dateOverride).toBe('2026-12-18');
    await page.reload();
    await expect(chips(page)).toHaveText('2026-12-18 14:30');
});

test('undo takes back a removed chip', async ({ page }) => {
    await page.keyboard.type('. march planning');
    await page.keyboard.press('Enter');
    await chips(page).click();
    await page.getByRole('button', { name: 'Remove date' }).click();
    await expect(chips(page)).toHaveCount(0);

    await view(page).click();
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Enter');
    await expect(chips(page)).toHaveText('2027-03');
});

test('changing the date phrase clears the override and other edits keep it', async ({ page }) => {
    await page.keyboard.type('. fri call');
    await page.keyboard.press('Enter');
    await chips(page).click();
    await page.getByLabel('Date').fill('2026-12-18');
    await expect(chips(page)).toHaveText('2026-12-18');

    await view(page).click();
    await page.keyboard.press('End');
    await page.keyboard.type(' mum');
    await page.keyboard.press('Enter');
    await expect(chips(page)).toHaveText('2026-12-18');
    await expect(view(page)).toHaveText('2026-12-18call mum');

    await view(page).click();
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    for (let i = 0; i < 3; i++) await page.keyboard.press('Delete');
    await page.keyboard.type('sat');
    await page.keyboard.press('Enter');
    await expect(chips(page)).toHaveText('2026-12-12');
    await expect.poll(async () => (await storedBlock(page, '2026-12-09', '. sat call mum'))?.dateOverride).toBeUndefined();
});

test('the chip of a task on the Tasks screen can be removed too', async ({ page }) => {
    await page.keyboard.type('. fri call');
    await page.keyboard.press('Enter');
    await expect(chips(page)).toHaveText('2026-12-11');
    await page.evaluate(() => { location.hash = '#/tasks'; });

    const task = page.getByTestId('task').first();
    await expect(task.locator('.date-chip')).toHaveText('2026-12-11');
    await task.locator('.date-chip').click();
    await page.getByRole('button', { name: 'Remove date' }).click();
    await expect(task.locator('.date-chip')).toHaveCount(0);
    await expect(task.locator('.block-view')).toHaveText('fri call');
    await expect(page.getByTestId('tasks-screen').locator('textarea')).toHaveCount(0);
});

test('a corrected date moves a task to the group of the corrected day, and removing it makes the task undated', async ({ page }) => {
    await page.keyboard.type('. 2027 Mar 14 renew passport');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedTexts(page, '2026-12-09')).toContain('. 2027 Mar 14 renew passport');
    await page.evaluate(() => { location.hash = '#/tasks'; });

    const group = name => page.locator(`[data-testid=task-group][data-group=${name}]`);
    const task = group('upcoming').getByTestId('task');
    await expect(task).toHaveCount(1);
    await task.locator('.date-chip').click();
    await page.getByLabel('Date').fill('2026-12-09');
    await expect(group('today').getByTestId('task').locator('.date-chip')).toHaveText('2026-12-09');
    await expect(group('upcoming')).toHaveCount(0);

    await group('today').locator('.date-chip').click();
    await page.getByRole('button', { name: 'Remove date' }).click();
    await expect(group('undated').getByTestId('task').filter({ hasText: 'renew passport' })).toHaveCount(1);
    await expect(group('today')).toHaveCount(0);
});

test('a corrected date moves a block into the Scheduled here of the corrected day', async ({ page }) => {
    await page.keyboard.type('o fri dentist');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedTexts(page, '2026-12-09')).toContain('o fri dentist');
    await chips(page).click();
    await page.getByLabel('Date').fill('2026-12-14');
    await expect(chips(page)).toHaveText('2026-12-14');
    await expect.poll(async () => (await storedBlock(page, '2026-12-09', 'o fri dentist'))?.dateOverride).toBe('2026-12-14');

    const scheduled = page.getByTestId('scheduled-here').filter({ visible: true });
    await page.evaluate(() => { location.hash = '#/page/2026-12-11'; });
    await expect(page.getByTestId('page-title')).toHaveText('2026-12-11');
    await expect(scheduled).toHaveCount(0);
    await page.evaluate(() => { location.hash = '#/page/2026-12-14'; });
    await expect(page.getByTestId('page-title')).toHaveText('2026-12-14');
    await expect(scheduled.getByTestId('scheduled')).toHaveCount(1);
    await expect(scheduled.getByTestId('scheduled').locator('.date-chip')).toHaveText('2026-12-14');
});

test('a month chip is corrected in a text field, and a bad value is ignored', async ({ page }) => {
    await page.keyboard.type('. march planning');
    await page.keyboard.press('Enter');
    await expect(chips(page)).toHaveText('2027-03');
    await chips(page).click();
    const field = page.getByLabel('Date');
    await expect(field).toHaveValue('2027-03');
    await field.fill('soon');
    await field.press('Enter');
    await expect(chips(page)).toHaveText('2027-03');
    await expect.poll(async () => (await storedBlock(page, '2026-12-09', '. march planning'))?.dateOverride).toBeUndefined();

    await field.fill('2027-04');
    await field.press('Enter');
    await expect(chips(page)).toHaveText('2027-04');
    await expect.poll(async () => (await storedBlock(page, '2026-12-09', '. march planning'))?.dateOverride).toBe('2027-04');
});
