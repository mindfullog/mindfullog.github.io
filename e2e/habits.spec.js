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
