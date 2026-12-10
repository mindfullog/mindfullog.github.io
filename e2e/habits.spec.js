import { test, expect } from '@playwright/test';

const pageBlocks = page => page.getByTestId('page-screen').getByTestId('page-block');

async function openPage(page, title) {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.evaluate(title => { location.hash = `#/page/${title}`; }, title);
    await expect(page.getByTestId('page-title')).toHaveText(title);
}

async function writeFirstBlock(page, lines) {
    await pageBlocks(page).first().locator('.block-view').click();
    for (const [index, line] of lines.entries()) {
        if (index > 0) await page.keyboard.press('Shift+Enter');
        await page.keyboard.type(line);
    }
}

test('slice 10: the first block of a page shows its properties as a table when it is not focused', async ({ page }) => {
    await openPage(page, 'habits/water');
    await writeFirstBlock(page, ['type:: quantified', 'goal:: 2000', 'a free line']);
    await expect(page.getByTestId('page-screen').locator('textarea')).toHaveValue('type:: quantified\ngoal:: 2000\na free line');
    await expect(page.getByTestId('property-row')).toHaveCount(0);

    await page.keyboard.press('Enter');
    const rows = page.getByTestId('property-row');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toHaveText(/type\s*quantified/);
    await expect(rows.nth(1)).toHaveText(/goal\s*2000/);
    await expect(pageBlocks(page).first().locator('.block-view')).toHaveText('a free line');

    await rows.first().click();
    await expect(page.getByTestId('page-screen').locator('textarea')).toBeFocused();
});

test('slice 10: properties are read only from the first top-level block', async ({ page }) => {
    await openPage(page, 'habits/read');
    await writeFirstBlock(page, ['intro']);
    await page.keyboard.press('Enter');
    await page.keyboard.type('type:: boolean');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.type('goal:: 1');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('property-row')).toHaveCount(0);
    await expect(pageBlocks(page).nth(1).locator('.block-view')).toHaveText('type:: boolean');
});

const seedPage = (page, title, text) => page.evaluate(async ([title, text]) => {
    const { putRecord } = await import('/src/store.js');
    const id = `page:${title}`;
    await putRecord({ id, type: 'page', hlc: '0000000001000-0000-seed', base: null, deleted: false, data: { title, kind: 'named', createdAt: '2026-12-09T09:00:00.000Z' } });
    await putRecord({ id: `B-${title}`, type: 'block', hlc: '0000000002000-0000-seed', base: null, deleted: false, data: { pageId: id, parentId: null, order: 'n', text, createdAt: '2026-12-09T09:00:00.000Z' } });
}, [title, text]);

const storedBlocks = (page, title) => page.evaluate(async title => {
    const { blocksOfPage } = await import('/src/store.js');
    return (await blocksOfPage(`page:${title}`)).map(block => block.data.text);
}, title);

test('slice 10: an entry for a known habit shows its name and values with no warning', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await seedPage(page, 'habits/water', 'type:: quantified\nparams:: amount ml\ngoal:: 2000');
    await seedPage(page, 'habits/workout', 'type:: quantified\nparams:: weight kg, reps');
    await seedPage(page, 'habits/read', 'type:: boolean');
    await page.reload();
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('= water 250');
    await page.keyboard.press('Enter');
    await page.keyboard.type('= workout 60x10');
    await page.keyboard.press('Enter');
    await page.keyboard.type('= read');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('habit-entry')).toHaveText(['water 250 ml', 'workout 60 kg × 10', 'read']);
    await expect(page.getByTestId('habit-warning')).toHaveCount(0);
    await expect(page.getByTestId('create-habit')).toHaveCount(0);
});

test('slice 10: an entry for an unknown habit warns, and Create habit makes the habit page', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('= unknownhabit');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('habit-warning')).toHaveCount(1);
    await page.getByTestId('create-habit').click();
    await expect(page.getByTestId('habit-warning')).toHaveCount(0);
    await expect(page.getByTestId('create-habit')).toHaveCount(0);
    await expect(page.getByTestId('habit-entry')).toHaveText('unknownhabit');
    await expect.poll(() => storedBlocks(page, 'habits/unknownhabit')).toEqual(['type:: boolean\nparams::\ngoal::']);
    await page.evaluate(() => { location.hash = '#/page/habits/unknownhabit'; });
    await expect(page.getByTestId('page-title')).toHaveText('habits/unknownhabit');
    await expect(page.getByTestId('property-row')).toHaveCount(3);
});

test('slice 10: an entry in a block with properties is checked against the habit pages too', async ({ page }) => {
    await openPage(page, 'scratch');
    await writeFirstBlock(page, ['note:: x', '= unknownhabit']);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('property-row')).toHaveCount(1);
    await expect(page.getByTestId('habit-warning')).toHaveCount(1);
});

test('slice 10: tapping Create habit twice at once makes one template block', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('= twice');
    await page.keyboard.press('Enter');
    await page.getByTestId('create-habit').evaluate(button => { button.click(); button.click(); });
    await expect(page.getByTestId('create-habit')).toHaveCount(0);
    await expect.poll(() => storedBlocks(page, 'habits/twice')).toEqual(['type:: boolean\nparams::\ngoal::']);
});

test('slice 10: a value that is not numbers is flagged', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('= water lots');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('habit-entry')).toHaveText('water lots');
    await expect(page.getByTestId('habit-invalid')).toHaveCount(1);
});
