import { test, expect } from '@playwright/test';
import { storedTexts } from './helpers.js';

// Wednesday 2026-12-09.
const TODAY = new Date(2026, 11, 9, 10, 0);

const goTo = (page, hash) => page.evaluate(hash => { location.hash = hash; }, hash);
const month = (page, value) => page.locator(`[data-testid=future-month][data-month="${value}"]`);

test('slice 07 demo: < into the Future Log, typing under no month, /goal, month page, /schedule', async ({ page }) => {
    const problems = [];
    page.on('console', msg => { if (msg.type() === 'error') problems.push(msg.text()); });
    page.on('pageerror', err => problems.push(err.stack));
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();

    // 1. A `<` block typed on today's page shows under March on the 2027 Future Log.
    await page.keyboard.type('< 2027 Mar call bank');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('glyph').first()).toHaveAttribute('data-glyph', '‹');
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Future' }).click();
    await expect(page.getByTestId('future-title')).toHaveText('Future Log 2026');
    await page.getByTestId('future-next').click();
    await expect(page.getByTestId('future-title')).toHaveText('Future Log 2027');
    await expect(month(page, '2027-03').getByTestId('future-item')).toContainText('call bank');
    await expect(month(page, '2027-04').getByTestId('future-item')).toHaveCount(0);

    // 2. A block typed under "this year, no month" is stored on future/2027.
    await expect(page.getByTestId('future-no-month')).toBeVisible();
    await page.getByTestId('page-block').first().locator('.block-view, textarea').click();
    await page.keyboard.type('learn piano');
    await expect.poll(() => storedTexts(page, 'future/2027')).toEqual(['learn piano']);

    // 3. `/goal read 2 books` in the palette lands on the current month page.
    await page.keyboard.press('ControlOrMeta+k');
    // A fixed clock lets the page's outliner take focus back from the field, so the field is clicked as well.
    const field = page.getByRole('dialog', { name: 'Search' }).getByRole('combobox');
    await field.click();
    await expect(field).toBeFocused();
    await page.keyboard.type('/goal read 2 books');
    await expect(page.getByRole('option').locator('[data-palette-label]')).toHaveText(["Add goal 'read 2 books' to 2026-12"]);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/page\/2026-12$/);
    await expect(page.getByTestId('page-block').filter({ visible: true })).toContainText(['read 2 books']);
    await expect.poll(() => storedTexts(page, '2026-12')).toEqual(['. read 2 books']);

    // 4. The month page of March 2027 lists the scheduled block.
    await goTo(page, '#/page/2027-03');
    const scheduled = page.getByTestId('scheduled').filter({ visible: true });
    await expect(scheduled).toHaveCount(1);
    await expect(scheduled).toContainText('call bank');

    // `/schedule` opens the date editor at once; the date picked is written into the text.
    await goTo(page, '#/');
    const last = page.locator('[data-testid=day][data-title="2026-12-09"]').getByTestId('block').last();
    await last.locator('.block-view, textarea').click();
    await page.keyboard.press('Control+End');
    if ((await page.locator('textarea:focus').inputValue()) !== '') await page.keyboard.press('Enter');
    await page.keyboard.type('pay tax /sch');
    await page.keyboard.press('Enter');
    const editor = page.getByTestId('date-editor').filter({ visible: true });
    await expect(editor.getByLabel('Date', { exact: true })).toBeFocused();
    await editor.getByLabel('Date', { exact: true }).fill('2027-04-15');
    await page.keyboard.press('Escape');
    await expect.poll(() => storedTexts(page, '2026-12-09')).toEqual(['< 2027 Mar call bank', '< 2027-04-15 pay tax ']);

    expect(problems).toEqual([]);
});

test('a month-dated block typed on a new future page shows under its month once focus leaves it', async ({ page }) => {
    await page.goto('/#/future/2030');
    await page.getByTestId('page-block').first().locator('.block-view, textarea').click();
    await page.keyboard.type('< 2030 Jun move house');
    await page.getByTestId('future-title').click();
    await expect(month(page, '2030-06').getByTestId('future-item')).toContainText('move house');
});

test('a removed date phrase is corrected by /schedule rather than doubled', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('. 2027 Mar call');
    await page.keyboard.press('Enter');
    const chip = page.locator('.date-chip').first();
    await chip.click();
    await page.getByTestId('date-editor').filter({ visible: true }).getByRole('button', { name: 'Remove date' }).click();
    const first = page.getByTestId('block').first();
    await first.locator('.block-view').click();
    await page.keyboard.press('End');
    await page.keyboard.type(' /sch');
    await page.keyboard.press('Enter');
    await page.getByTestId('date-editor').filter({ visible: true }).getByLabel('Date', { exact: true }).fill('2027-05-14');
    await page.keyboard.press('Escape');
    await expect.poll(() => page.evaluate(async () => {
        const { blocksOfPage } = await import('/src/store.js');
        const { pageId, journalTitle } = await import('/src/records.js');
        return (await blocksOfPage(pageId(journalTitle(new Date())))).filter(block => block.data.text.includes('call')).map(block => [block.data.text, block.data.dateOverride]);
    })).toEqual([['< 2027 Mar call ', '2027-05-14']]);
});
