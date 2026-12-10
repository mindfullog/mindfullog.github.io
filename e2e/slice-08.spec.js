import { test, expect } from './fixtures.js';
import { seedDay, storedTexts } from './helpers.js';

// Wednesday 2026-12-09.
const TODAY = new Date(2026, 11, 9, 10, 0);

const goTo = (page, hash) => page.evaluate(hash => { location.hash = hash; }, hash);
const day = (page, title) => page.locator(`[data-testid=day][data-title="${title}"]`);
const panel = page => page.getByTestId('open-from-earlier').filter({ visible: true });
const task = (page, text) => panel(page).getByTestId('earlier-task').filter({ hasText: text });

// A block under another, straight into IndexedDB.
const seedChild = (page, title, id, parentId, text) => page.evaluate(async ([title, id, parentId, text]) => {
    const { putRecord } = await import('/src/store.js');
    await putRecord({ id, type: 'block', hlc: '0000000003000-0000-seed', base: null, deleted: false, data: { pageId: `page:${title}`, parentId, order: 'n', text, createdAt: `${title}T09:00:00.000Z` } });
}, [title, id, parentId, text]);

const seedMonth = (page, title, text) => page.evaluate(async ([title, text]) => {
    const { putRecord } = await import('/src/store.js');
    await putRecord({ id: `page:${title}`, type: 'page', hlc: '0000000004000-0000-seed', base: null, deleted: false, data: { title, kind: 'month', createdAt: `${title}-01T09:00:00.000Z` } });
    await putRecord({ id: `M${title}`, type: 'block', hlc: '0000000004001-0000-seed', base: null, deleted: false, data: { pageId: `page:${title}`, parentId: null, order: 'n', text, createdAt: `${title}-01T09:00:00.000Z` } });
}, [title, text]);

test('slice 08 demo: open from earlier, migrate, schedule, untyped lines, month migration', async ({ page }) => {
    const problems = [];
    page.on('console', msg => { if (msg.type() === 'error') problems.push(msg.text()); });
    page.on('pageerror', err => problems.push(err.stack));
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();

    // 1. Two tasks left open yesterday, one with open and done children; an untyped line 3 days ago; then today opens.
    await seedDay(page, '2026-12-08', ['. pay rent', '. call bank', 'x done already'], 1000);
    await seedChild(page, '2026-12-08', 'child-open', 'B2026-12-08-0', '. find cheque');
    await seedChild(page, '2026-12-08', 'child-done', 'B2026-12-08-0', 'x signed');
    await seedDay(page, '2026-12-06', ['buy stamps', '- a kept note'], 2000);
    await seedDay(page, '2026-12-01', ['too old'], 2500);
    await seedMonth(page, '2026-12', '. read 2 books');
    await page.reload();

    // 2. The panel lists both, and not the child, which moves with its parent.
    await expect(panel(page).getByTestId('earlier-task')).toHaveText([/pay rent/, /call bank/]);
    await task(page, 'pay rent').getByTestId('migrate').click();
    await expect(panel(page).getByTestId('earlier-task')).toHaveText([/call bank/]);
    await expect.poll(() => storedTexts(page, '2026-12-08')).toEqual(['. call bank', '> find cheque', '> pay rent', 'x done already', 'x signed']);
    const today = day(page, '2026-12-09');
    await expect(today.getByTestId('block').filter({ hasText: 'pay rent' }).getByTestId('glyph')).toHaveAttribute('data-glyph', '•');
    await expect(today.getByTestId('block').filter({ hasText: 'find cheque' })).toHaveAttribute('data-depth', '1');
    await expect(today.getByTestId('block').filter({ hasText: 'signed' })).toHaveCount(0);
    await expect(day(page, '2026-12-08').getByTestId('block').filter({ hasText: 'pay rent' }).getByTestId('glyph')).toHaveAttribute('data-glyph', '›');
    await expect.poll(() => storedTexts(page, '2026-12-09')).toEqual(['. find cheque', '. pay rent']);

    // 3. Schedule the other to next month: the date editor opens at once.
    await task(page, 'call bank').getByTestId('schedule').click();
    const editor = panel(page).getByTestId('date-editor');
    await expect(editor.getByLabel('Date', { exact: true })).toBeFocused();
    await editor.getByLabel('Date', { exact: true }).fill('2027-01-15');
    await editor.getByLabel('Date', { exact: true }).press('Escape');
    await expect(panel(page).getByTestId('earlier-task')).toHaveCount(0);
    await expect.poll(() => storedTexts(page, '2026-12-08')).toContain('< 2027-01-15 call bank');

    // 4. An untyped line from 3 days ago is listed, not one from 8 days ago; make it a task.
    await expect(panel(page).getByTestId('earlier-note')).toHaveText([/buy stamps/]);
    await panel(page).getByTestId('earlier-note').getByTestId('make-task').click();
    await expect(panel(page).getByTestId('earlier-note')).toHaveCount(0);
    await expect(panel(page).getByTestId('earlier-task')).toHaveText([/buy stamps/]);
    await expect.poll(() => storedTexts(page, '2026-12-06')).toEqual(['- a kept note', '. buy stamps']);

    // Cancel strikes it through, and it leaves the panel.
    await task(page, 'buy stamps').getByTestId('cancel').click();
    await expect(panel(page)).toBeHidden();
    await expect.poll(() => storedTexts(page, '2026-12-06')).toEqual(['- a kept note', '~ buy stamps']);

    // 5. The 1st of next month: Start day offers the month migration, and the month page lists last month's open goals.
    // The jump to 1 January is longer than the default 7-day idle timeout (slice 12), which would lock the node.
    await page.evaluate(async () => (await import('/src/store.js')).setMeta('idleTimeout', 30 * 24 * 60 * 60 * 1000));
    await page.clock.setFixedTime(new Date(2027, 0, 1, 9, 0));
    await page.reload();
    const toast = page.getByRole('status');
    await expect(toast).toContainText('1 open goal in 2026-12');
    await expect(page.locator('textarea')).toBeFocused();
    await toast.getByRole('button', { name: 'Migrate goals' }).click();
    await expect(page).toHaveURL(/#\/page\/2027-01$/);
    await expect(panel(page).getByTestId('earlier-task')).toHaveText([/read 2 books/]);
    await task(page, 'read 2 books').getByTestId('migrate').click();
    await expect(panel(page)).toBeHidden();
    await expect.poll(() => storedTexts(page, '2027-01')).toEqual(['. read 2 books']);
    await expect.poll(() => storedTexts(page, '2026-12')).toEqual(['> read 2 books']);
    await expect(page.getByTestId('page-block').filter({ hasText: 'read 2 books' })).toBeVisible();
    // A later open of the same day does not offer it again.
    await goTo(page, '#/');
    await page.reload();
    await expect(page.locator('textarea')).toBeFocused();
    await expect(toast).toBeHidden();
    expect(problems).toEqual([]);
});

test('Migrate all, Keep and undo', async ({ page }) => {
    await page.clock.setFixedTime(TODAY);
    await page.goto('/');
    await seedDay(page, '2026-12-07', ['. one', '. two', 'jot'], 1000);
    await page.reload();
    await expect(panel(page).getByTestId('earlier-task')).toHaveCount(2);
    // Schedule closed without a date leaves the task open.
    await panel(page).getByTestId('earlier-task').first().getByTestId('schedule').click();
    await expect(panel(page).getByTestId('date-editor').getByLabel('Date', { exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(panel(page).getByTestId('date-editor')).toHaveCount(0);
    await expect.poll(() => storedTexts(page, '2026-12-07')).toEqual(['. one', '. two', 'jot']);
    await panel(page).getByTestId('keep-note').click();
    await expect(panel(page).getByTestId('earlier-note')).toHaveCount(0);
    await panel(page).getByTestId('migrate-all').click();
    await expect(panel(page)).toBeHidden();
    await expect.poll(() => storedTexts(page, '2026-12-07')).toEqual(['- jot', '> one', '> two']);
    await expect.poll(() => storedTexts(page, '2026-12-09')).toEqual(['. one', '. two']);
    await day(page, '2026-12-09').getByTestId('block').first().locator('.block-view, textarea').click();
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(() => storedTexts(page, '2026-12-09')).toEqual([]);
    await expect.poll(() => storedTexts(page, '2026-12-07')).toEqual(['- jot', '. one', '. two']);
    await expect(panel(page).getByTestId('earlier-task')).toHaveCount(2);
});

test('Start day makes no month offer when last month has no open goals', async ({ page }) => {
    await page.clock.setFixedTime(new Date(2027, 0, 1, 9, 0));
    await page.goto('/');
    await seedDay(page, '2026-12-30', ['a day in December'], 1000);
    await page.evaluate(async () => {
        const { deleteRecord } = await import('/src/records.js');
        const { getRecord, putRecord } = await import('/src/store.js');
        await putRecord(deleteRecord(await getRecord('page:2027-01-01'), '0000000009000-0000-seed'));
    });
    await page.reload();
    await expect(page.locator('textarea')).toBeFocused();
    await expect(page.getByRole('status')).toBeHidden();
});
