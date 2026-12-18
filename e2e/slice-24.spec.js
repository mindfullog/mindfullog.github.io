import { test, expect } from './fixtures.js';

const goTo = (page, hash) => page.evaluate(hash => { location.hash = hash; }, hash);
const blurEditor = page => page.evaluate(() => document.activeElement?.blur());
const favourites = page => page.getByTestId('favourite-list-item');
const recent = page => page.getByTestId('page-list-item');

async function star(page, title, heading = title) {
    await goTo(page, `#/page/${title}`);
    await expect(page.getByTestId('page-title')).toHaveText(heading);
    const button = page.getByTestId('page-favourite');
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
}

test('slice 24: favourites show at the top of Pages, hide while searching, follow a rename, and p s unstars', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
    const problems = [];
    page.on('pageerror', err => problems.push(err.message));
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.insertText('read [[reading/books]] and [[ideas]] and [[2026-12-01]]');
    await page.keyboard.press('Enter');

    await goTo(page, '#/pages');
    await expect(page.getByTestId('favourites-section')).toBeHidden();

    // 1-2: starred pages sit in Favourites, alphabetical by raw title, and leave the recent list.
    await star(page, 'reading/books');
    await star(page, '2026-12-01', "1 Dec '26 Tue");
    await page.reload();
    await expect(page.getByTestId('page-favourite')).toHaveAttribute('aria-pressed', 'true');
    await goTo(page, '#/pages');
    await expect(favourites(page)).toHaveCount(2);
    await expect(favourites(page).nth(1)).toHaveText('reading/books');
    await expect(favourites(page).first().locator('a')).toHaveAttribute('href', '#/journal/2026-12-01');
    await expect(recent(page).filter({ hasText: 'reading/books' })).toHaveCount(0);
    await expect(recent(page).filter({ hasText: 'ideas' })).toHaveCount(1);

    // 3: searching hides the section and marks favourites in the flat results.
    await page.getByTestId('pages-search').fill('books');
    await expect(page.getByTestId('favourites-section')).toBeHidden();
    const hit = recent(page).filter({ hasText: 'reading/books' });
    await expect(hit).toHaveCount(1);
    await expect(hit.getByLabel('Favourite')).toBeVisible();
    await page.getByTestId('pages-search').fill('');

    // 4: p s on the page screen unstars.
    await goTo(page, '#/page/reading/books');
    await expect(page.getByTestId('page-favourite')).toHaveAttribute('aria-pressed', 'true');
    await blurEditor(page);
    await page.keyboard.press('p');
    await page.keyboard.press('s');
    await expect(page.getByTestId('page-favourite')).toHaveAttribute('aria-pressed', 'false');
    await goTo(page, '#/pages');
    await expect(favourites(page)).toHaveCount(1);
    await expect(recent(page).filter({ hasText: 'reading/books' })).toHaveCount(1);

    // 4b: Alt+p s toggles from inside a block; the Journal's p s changes nothing.
    await goTo(page, '#/page/reading/books');
    await expect(page.getByTestId('page-title')).toHaveText('reading/books');
    await page.getByTestId('page-screen').getByTestId('page-block').first().locator('.block-view').click();
    await page.keyboard.press('Alt+p');
    await page.keyboard.press('s');
    await expect(page.getByTestId('page-favourite')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Alt+p');
    await page.keyboard.press('s');
    await expect(page.getByTestId('page-favourite')).toHaveAttribute('aria-pressed', 'false');
    await goTo(page, '#/');
    await blurEditor(page);
    await page.keyboard.press('p');
    await page.keyboard.press('s');
    await goTo(page, '#/pages');
    await expect(favourites(page)).toHaveCount(1);

    // 5: a starred page stays starred under its new title.
    await star(page, 'ideas');
    await page.getByTestId('page-rename').click();
    await page.getByTestId('rename-input').fill('ideas/2027');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/page\/ideas\/2027$/);
    await expect(page.getByTestId('page-favourite')).toHaveAttribute('aria-pressed', 'true');
    await goTo(page, '#/pages');
    await expect(favourites(page)).toHaveCount(2);
    await expect(favourites(page).nth(1)).toHaveText('ideas/2027');

    expect(problems).toEqual([]);
});
