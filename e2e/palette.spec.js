import { test, expect } from './fixtures.js';
import { today } from './helpers.js';

const dialog = page => page.getByRole('dialog', { name: 'Search' });
const field = page => dialog(page).getByRole('combobox');
const labels = page => dialog(page).getByRole('option').locator('[data-palette-label]');
const storedPage = (page, id) => page.evaluate(async id => {
    const { getRecord } = await import('/src/store.js');
    return getRecord(id);
}, id);
async function openPalette(page) {
    await page.keyboard.press('ControlOrMeta+k');
    await expect(field(page)).toBeFocused();
}

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('Dune [[reading/books]]');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedPage(page, 'page:reading/books')).toMatchObject({ data: { title: 'reading/books' } });
    await page.evaluate(() => { location.hash = '#/settings'; });
    await expect(page.getByTestId('settings-screen')).toBeVisible();
});

test('Cmd-K, then "dune": the Dune block is found and opens its page with the caret in it', async ({ page }) => {
    await openPalette(page);
    await page.keyboard.type('dune');
    await expect(labels(page)).toHaveText(['Dune [[reading/books]]', "Create page 'dune'"]);
    await expect(dialog(page).getByRole('option').first()).toContainText(today().shown);
    await page.keyboard.press('Enter');
    await expect(dialog(page)).toBeHidden();
    await expect(page).toHaveURL(/#\/journal\/\d{4}-\d{2}-\d{2}$/);
    await expect(page.locator('textarea')).toBeFocused();
    await expect(page.locator('textarea')).toHaveValue('Dune [[reading/books]]');
});

test('a page title is found and opens that page', async ({ page }) => {
    await openPalette(page);
    await page.keyboard.type('read');
    await expect(labels(page).first()).toHaveText('reading/books');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/page\/reading\/books$/);
    await expect(page.getByTestId('page-title')).toHaveText('reading/books');
});

test('arrow keys move the selection, and Enter opens the selected row', async ({ page }) => {
    await page.evaluate(() => { location.hash = '#/'; });
    await page.locator('textarea').click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Also [[reading/papers]]');
    await page.keyboard.press('Enter');
    await expect.poll(() => storedPage(page, 'page:reading/papers')).not.toBeUndefined();
    await openPalette(page);
    await page.keyboard.type('reading');
    await expect(labels(page)).toHaveCount(5);
    await page.keyboard.press('ArrowDown');
    const selected = dialog(page).locator('[aria-selected=true] [data-palette-label]');
    const title = await selected.textContent();
    expect(['reading/books', 'reading/papers']).toContain(title);
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('page-title')).toHaveText(title);
    await openPalette(page);
    await page.keyboard.type('reading');
    await expect(labels(page)).toHaveCount(5);
    await page.keyboard.press('ArrowUp');
    await expect(dialog(page).locator('[aria-selected=true] [data-palette-label]')).toHaveText("Create page 'reading'");
});

test('a new name offers "Create page"; choosing it opens the page and it exists after a reload', async ({ page }) => {
    await openPalette(page);
    await page.keyboard.type('gardening');
    await expect(labels(page)).toHaveText(["Create page 'gardening'"]);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#\/page\/gardening$/);
    await expect(page.getByTestId('page-title')).toHaveText('gardening');
    await expect.poll(() => storedPage(page, 'page:gardening')).toMatchObject({ data: { title: 'gardening', kind: 'named' } });
    await page.reload();
    await expect(page.getByTestId('page-title')).toHaveText('gardening');
    await expect(page.getByTestId('page-title')).toBeVisible();
    await expect.poll(() => page.evaluate(async () => {
        const { searchIndex } = await import('/src/search.js');
        return searchIndex.pages('garden').length;
    })).toBe(1);
    await openPalette(page);
    await page.keyboard.type('garden');
    await expect(labels(page).first()).toHaveText('gardening');
});

test('Escape closes the palette; a second Cmd-K opens it empty', async ({ page }) => {
    await openPalette(page);
    await page.keyboard.type('dune');
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    await openPalette(page);
    await expect(field(page)).toHaveValue('');
    await expect(labels(page)).toHaveCount(0);
});

test('the palette icon opens it on a phone and is absent on desktop; the palette fits the screen', async ({ page }, info) => {
    const icon = page.getByRole('button', { name: 'Search' });
    if (info.project.name !== 'phone') {
        await expect(icon).toBeHidden();
        return;
    }
    await expect(icon).toBeVisible();
    await icon.click();
    await expect(field(page)).toBeFocused();
    await page.keyboard.type('dune');
    await expect(labels(page).first()).toHaveText('Dune [[reading/books]]');
    const box = await dialog(page).boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    await dialog(page).getByRole('option').first().click();
    await expect(page.locator('textarea').first()).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
