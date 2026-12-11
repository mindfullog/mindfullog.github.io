import { test, expect } from './fixtures.js';

const overlay = page => page.getByTestId('shortcut-overlay');
const blurEditor = page => page.evaluate(() => document.activeElement?.blur());
const goTo = (page, hash) => page.evaluate(hash => { location.hash = hash; }, hash);
const hash = page => page.evaluate(() => location.hash);

test('go sequences open each screen and Back returns', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
    const problems = [];
    page.on('pageerror', err => problems.push(err.stack));
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await blurEditor(page);

    await page.keyboard.press('g');
    await expect(overlay(page)).toBeVisible();
    await expect(overlay(page)).toContainText('Calendar');
    await page.keyboard.press('c');
    await expect(overlay(page)).toBeHidden();
    expect(await hash(page)).toBe('#/calendar');
    await expect(page.getByTestId('calendar-screen')).toBeVisible();

    for (const [key, expected] of [['t', '#/tasks'], ['p', '#/pages'], ['f', '#/future'], ['h', '#/habits'], ['s', '#/settings'], ['j', '#/'], ['d', '#/']]) {
        await page.keyboard.press('g');
        await page.keyboard.press(key);
        expect(await hash(page)).toBe(expected);
        await page.waitForTimeout(150);
    }

    await goTo(page, '#/pages');
    await page.waitForTimeout(150);
    await page.goBack();
    await page.waitForTimeout(150);
    expect(await hash(page)).toBe('#/');

    // Timeout, Esc, click and unknown key all cancel.
    await page.keyboard.press('g');
    await expect(overlay(page)).toBeVisible();
    await page.waitForTimeout(4200);
    await expect(overlay(page)).toBeHidden();
    await page.keyboard.press('g');
    await page.keyboard.press('Escape');
    await expect(overlay(page)).toBeHidden();
    await page.keyboard.press('g');
    await page.mouse.click(5, 5);
    await expect(overlay(page)).toBeHidden();
    await page.keyboard.press('g');
    await page.keyboard.press('z');
    await expect(overlay(page)).toBeHidden();
    expect(await hash(page)).toBe('#/');
    expect(problems).toEqual([]);
});

test('g does nothing while typing, with a modifier or with the palette open', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('g');
    await expect(page.locator('textarea')).toHaveValue('g');
    await expect(overlay(page)).toBeHidden();

    await blurEditor(page);
    await page.keyboard.press('ControlOrMeta+g');
    await expect(overlay(page)).toBeHidden();

    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible();
    await page.keyboard.type('g');
    await expect(page.getByRole('combobox')).toHaveValue('g');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeHidden();
    await page.keyboard.press('Escape');
    await blurEditor(page);
    await page.keyboard.press('g');
    await expect(overlay(page)).toBeVisible();
});

const help = page => page.getByRole('dialog', { name: 'Keyboard shortcuts' });

test('? opens the shortcut overlay with every group and closes on ?, Esc and click', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
    const problems = [];
    page.on('pageerror', err => problems.push(err.stack));
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('?');
    await expect(page.locator('textarea')).toHaveValue('?');
    await expect(help(page)).toBeHidden();

    await blurEditor(page);
    await page.keyboard.press('Shift+?');
    await expect(help(page)).toBeVisible();
    await expect(help(page)).toBeFocused();
    for (const group of ['Go', 'Editor', 'Global']) await expect(help(page).getByLabel(group, { exact: true })).toBeVisible();
    await expect(help(page).getByLabel('Go', { exact: true })).toContainText('Calendar');
    await expect(help(page).getByLabel('Go', { exact: true }).locator('li')).toHaveCount(8);

    const mod = await page.evaluate(() => (/Mac|iPhone|iPad/.test(navigator.platform) ? 'Cmd' : 'Ctrl'));
    await expect(help(page).getByLabel('Global', { exact: true })).toContainText(`${mod}+K`);
    await expect(help(page).getByLabel('Editor', { exact: true })).toContainText(`${mod}+Enter`);

    await page.keyboard.press('g');
    await expect(overlay(page)).toBeHidden();
    await page.keyboard.press('c');
    expect(await hash(page)).not.toBe('#/calendar');

    await page.keyboard.press('Shift+?');
    await expect(help(page)).toBeHidden();
    await page.keyboard.press('Shift+?');
    await expect(help(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(help(page)).toBeHidden();
    await page.keyboard.press('Shift+?');
    await expect(help(page)).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(help(page)).toBeHidden();

    await page.keyboard.press('g');
    await expect(overlay(page)).toBeVisible();
    await page.keyboard.press('Escape');
    expect(problems).toEqual([]);
});

test('? does nothing with the palette open or on a touch device', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await blurEditor(page);
    if (test.info().project.use.hasTouch) {
        await page.keyboard.press('Shift+?');
        await expect(help(page)).toBeHidden();
        return;
    }
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible();
    await page.keyboard.type('?');
    await expect(page.getByRole('combobox')).toHaveValue('?');
    await expect(help(page)).toBeHidden();
});

test('sidebar items show their go sequence as the tooltip', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Main' });
    for (const [label, key] of [['Journal', 'j'], ['Tasks', 't'], ['Pages', 'p'], ['Calendar', 'c'], ['Future', 'f'], ['Habits', 'h'], ['Settings', 's']]) {
        await expect(nav.getByRole('link', { name: label })).toHaveAttribute('title', `${label} (g ${key})`);
    }
});
