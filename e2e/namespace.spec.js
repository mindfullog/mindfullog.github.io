import { test, expect } from '@playwright/test';

const storedPage = (page, id) => page.evaluate(async id => {
    const { getRecord } = await import('/src/store.js');
    return getRecord(id);
}, id);

test('slice 05: a namespace page lists its direct children and a child link opens the child', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('Dune [[reading/books]]');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Wired [[reading/articles/tech]]');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedPage(page, 'page:reading/articles/tech')).toBeTruthy();

    // `reading` has no blocks and no page record of its own, yet it lists its direct children, `articles` among them
    // although only `reading/articles/tech` exists.
    await page.evaluate(() => { location.hash = '#/page/reading'; });
    await expect(page.getByTestId('page-title')).toHaveText('reading');
    await expect(page.getByTestId('namespace-child')).toHaveText(['articles', 'books']);

    await page.getByTestId('namespace-child').filter({ hasText: 'books' }).click();
    await expect(page).toHaveURL(/#\/page\/reading\/books$/);
    await expect(page.getByTestId('page-title')).toHaveText('reading/books');
    await expect(page.getByTestId('namespace-children')).toBeHidden();
});
