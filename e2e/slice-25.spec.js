import { test, expect } from './fixtures.js';
import { day, expandDay, storedTexts } from './helpers.js';

const TODAY = new Date(2026, 5, 15, 10, 0);
const YESTERDAY = new Date(2026, 5, 14, 10, 0);

const navLink = (page, name) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name });
const goTo = (page, hash) => page.evaluate(hash => { location.hash = hash; }, hash);
const glyphs = row => row.getByTestId('glyph').evaluateAll(spans => spans.map(span => span.dataset.glyph));
const task = (page, text) => page.getByTestId('task').filter({ has: page.locator('.block-view:not([data-testid=task-children] *)', { hasText: new RegExp(`^${text}$`) }) });

// Types one block per [text, tabs] entry as build does, and leaves the blank a task continues with.
async function typeBlocks(page, lines) {
    for (const [index, [text, tabs]] of lines.entries()) {
        if (index > 0) {
            await page.keyboard.press('Enter');
            if (/^(\* )?[.x] /.test(lines[index - 1][0])) await page.keyboard.press('Enter');
        }
        await page.keyboard.type(text);
        for (let i = 0; i < tabs; i++) await page.keyboard.press('Tab');
    }
}

// Seeds a named page with blocks given as [id, parentId, text]; the order is the list order.
async function seedPage(page, title, blocks) {
    await page.evaluate(async ([title, blocks]) => {
        const { putRecords } = await import('/src/store.js');
        const hlc = n => `${String(1700000000000 + n).padStart(13, '0')}-0000-seed`;
        const pageId = `page:${title}`;
        await putRecords([
            { id: pageId, type: 'page', hlc: hlc(0), base: null, deleted: false, data: { title, kind: 'named', createdAt: '2026-06-01T09:00:00.000Z' } },
            ...blocks.map(([id, parentId, text], index) => ({ id, type: 'block', hlc: hlc(index + 1), base: null, deleted: false, data: { pageId, parentId, order: 'bcdefghijklmnopqrstuvwxyz'[index], text, createdAt: '2026-06-01T09:00:00.000Z' } })),
        ]);
    }, [title, blocks]);
}

test('slice 25 demo 1-2: a task shows its collapsed subtree, which stays open across screens, and a sub-task is listed twice', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
    const problems = [];
    page.on('pageerror', err => problems.push(err.message));
    await page.clock.install({ time: TODAY });
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await typeBlocks(page, [['. pack', 0], ['check weather', 1], ['o 18:00 taxi', 0]]);

    await navLink(page, 'Tasks').click();
    await expect(page.getByTestId('task')).toHaveCount(1);
    const pack = task(page, 'pack');
    await expect(pack.getByTestId('task-children-toggle')).toHaveAttribute('data-count', '2');
    await expect(pack.getByTestId('task-child')).toHaveCount(0);

    await pack.getByTestId('task-children-toggle').click();
    await expect(pack.getByTestId('task-children-toggle')).toHaveAttribute('aria-expanded', 'true');
    await expect(pack.getByTestId('task-child')).toHaveCount(2);
    await expect(pack.getByTestId('task-child').locator('.block-view')).toHaveText(['check weather', /taxi$/]);
    expect(await glyphs(pack.getByTestId('task-children'))).toEqual(['–', '○']);
    await expect(page.getByTestId('task')).toHaveCount(1);

    // The expand toggle lasts for the session: it survives a screen switch.
    await navLink(page, 'Journal').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^15\/06\/2026/);
    await navLink(page, 'Tasks').click();
    await expect(task(page, 'pack').getByTestId('task-child')).toHaveCount(2);

    // 2: a sub-task is listed on its own and under its parent.
    await navLink(page, 'Journal').click();
    await day(page, '2026-06-15').getByTestId('block').last().locator('.block-text').click();
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('. passport');
    await navLink(page, 'Tasks').click();
    await expect(page.getByTestId('task')).toHaveCount(2);
    await expect(task(page, 'passport')).toHaveCount(1);
    await expect(task(page, 'pack').getByTestId('task-children-toggle')).toHaveAttribute('data-count', '3');
    await expect(task(page, 'pack').getByTestId('task-child').locator('.block-view')).toHaveText(['check weather', /taxi$/, 'passport']);
    await expect(task(page, 'passport').getByTestId('task-children-toggle')).toHaveCount(0);

    expect(problems).toEqual([]);
});

test('slice 25 demo 3-4: references show the subtree with fold sync and dedupe, and a child opens unfolded and focused on its day and on a named page', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
    const problems = [];
    page.on('pageerror', err => problems.push(err.message));
    await page.clock.install({ time: YESTERDAY });
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await typeBlocks(page, [['shelf', 0], ['#reading ', 1], ['chapter 3', 1]]);
    await expect.poll(() => storedTexts(page, '2026-06-14')).toEqual(['#reading ', 'chapter 3', 'shelf']);
    await page.clock.setFixedTime(TODAY);
    await page.reload();
    await seedPage(page, 'library', [['L1', null, 'shelf'], ['L2', 'L1', '#reading '], ['L3', 'L2', 'chapter 9']]);

    // 3: the reference shows the child; adding the link to the child lists the reference once.
    await goTo(page, '#/page/reading');
    await expect(page.getByTestId('page-title')).toHaveText('reading');
    const references = page.getByTestId('reference');
    await expect(references).toHaveCount(2);
    const mine = references.filter({ hasText: 'chapter 3' });
    await expect(mine.getByTestId('reference-child')).toHaveCount(1);
    await expect(mine.getByTestId('reference-child').locator('.block-view')).toHaveText('chapter 3');
    expect(await glyphs(mine.getByTestId('reference-children'))).toEqual(['–']);

    await goTo(page, '#/journal/2026-06-14');
    await expandDay(page, '2026-06-14');
    await blockLocator(page, 'chapter 3').locator('.block-view').click();
    await page.keyboard.press('End');
    await page.keyboard.type(' #reading');
    await page.keyboard.press('Escape');
    await goTo(page, '#/page/reading');
    await expect(page.getByTestId('page-title')).toHaveText('reading');
    await expect(references).toHaveCount(2);
    await expect(references.filter({ hasText: 'chapter 3' })).toHaveCount(1);
    await expect(references.filter({ hasText: 'chapter 3' }).getByTestId('reference-child')).toHaveCount(1);

    // Fold sync: the reference's fold arrow folds the block on its day too.
    const first = references.filter({ hasText: 'chapter 3' });
    await first.getByTestId('reference-fold').first().click();
    await expect(first.getByTestId('reference-child')).toHaveCount(0);
    await goTo(page, '#/journal/2026-06-14');
    await expandDay(page, '2026-06-14');
    await expect(blockLocator(page, 'chapter 3 #reading')).toBeHidden();
    await blockLocator(page, '#reading').getByTestId('block-fold').click();
    await goTo(page, '#/page/reading');
    await expect(page.getByTestId('page-title')).toHaveText('reading');
    await expect(references.filter({ hasText: 'chapter 3' }).getByTestId('reference-child')).toHaveCount(1);

    // 4: fold the day's ancestor, then click the child in the reference.
    await goTo(page, '#/journal/2026-06-14');
    await expandDay(page, '2026-06-14');
    await blockLocator(page, 'shelf').getByTestId('block-fold').click();
    await expect(blockLocator(page, 'chapter 3 #reading')).toBeHidden();
    await goTo(page, '#/page/reading');
    await expect(page.getByTestId('page-title')).toHaveText('reading');
    await references.filter({ hasText: 'chapter 3' }).getByTestId('reference-child-open').click();
    await expect(page).toHaveURL(/#\/journal\/2026-06-14\?block=/);
    await expect(day(page, '2026-06-14').getByTestId('day-fold')).toHaveAttribute('aria-expanded', 'true');
    const chapter = day(page, '2026-06-14').locator('textarea');
    await expect(chapter).toBeFocused();
    await expect(chapter).toHaveValue('chapter 3 #reading');
    await expect(chapter).toBeInViewport();
    await expect(blockLocator(page, 'shelf').getByTestId('block-fold')).toHaveAttribute('aria-expanded', 'true');

    // Back returns to the referencing page.
    await page.goBack();
    await expect(page).toHaveURL(/#\/page\/reading$/);
    await expect(page.getByTestId('page-title')).toHaveText('reading');

    // The same on a named page.
    await goTo(page, '#/page/library');
    await expect(page.getByTestId('page-title')).toHaveText('library');
    await page.getByTestId('page-block').filter({ hasText: 'shelf' }).getByTestId('block-fold').click();
    await expect(page.getByTestId('page-block').filter({ hasText: 'chapter 9' })).toBeHidden();
    await goTo(page, '#/page/reading');
    await expect(page.getByTestId('page-title')).toHaveText('reading');
    await references.filter({ hasText: 'chapter 9' }).getByTestId('reference-child-open').click();
    await expect(page).toHaveURL(/#\/page\/library\?block=L3$/);
    const ninth = page.getByTestId('page-screen').locator('textarea');
    await expect(ninth).toBeFocused();
    await expect(ninth).toHaveValue('chapter 9');
    await expect(ninth).toBeInViewport();
    await page.goBack();
    await expect(page).toHaveURL(/#\/page\/reading$/);

    expect(problems).toEqual([]);
});

test('slice 25: a Tasks child folds with the source page and opens on its page by a click, but not at the end of a selection', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
    const problems = [];
    page.on('pageerror', err => problems.push(err.message));
    await page.clock.install({ time: TODAY });
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await seedPage(page, 'plan', [['T1', null, '. pack'], ['T2', 'T1', 'note'], ['T3', 'T2', 'deep']]);
    await page.reload();

    await goTo(page, '#/tasks');
    await task(page, 'pack').getByTestId('task-children-toggle').click();
    await expect(task(page, 'pack').getByTestId('task-child')).toHaveCount(2);
    await task(page, 'pack').getByTestId('task-child-fold').first().click();
    await expect(task(page, 'pack').getByTestId('task-child')).toHaveCount(1);
    await expect(task(page, 'pack').getByTestId('task-children-toggle')).toHaveAttribute('data-count', '2');

    await goTo(page, '#/page/plan');
    await expect(page.getByTestId('page-block').filter({ hasText: 'deep' })).toBeHidden();
    await page.getByTestId('page-block').filter({ hasText: 'note' }).getByTestId('block-fold').click();
    await goTo(page, '#/tasks');
    await expect(task(page, 'pack').getByTestId('task-child')).toHaveCount(2);

    const note = task(page, 'pack').getByTestId('task-child-open').first();
    await note.evaluate(element => {
        const range = document.createRange();
        range.selectNodeContents(element);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
    });
    await note.click();
    await expect(page).toHaveURL(/#\/tasks$/);
    await page.evaluate(() => getSelection().removeAllRanges());
    await note.click();
    await expect(page).toHaveURL(/#\/page\/plan\?block=T2$/);
    expect(problems).toEqual([]);
});

function blockLocator(page, text) {
    return page.getByTestId('block').filter({ hasText: new RegExp(`^\\s*${text}\\s*$`) });
}
