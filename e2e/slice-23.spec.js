import { test, expect } from './fixtures.js';
import { loadControlled } from './helpers.js';

const hash = page => page.evaluate(() => location.hash);
const blurEditor = page => page.evaluate(() => document.activeElement?.blur());
const inView = locator => locator.evaluate(element => {
    const { top } = element.getBoundingClientRect();
    return top >= 0 && top < innerHeight / 2;
});

async function openTimers(page) {
    const toc = page.getByTestId('help-toc');
    await expect(toc).toBeVisible();
    await expect(toc.getByRole('link')).toHaveCount(11);
    await toc.getByRole('link', { name: 'Timers' }).click();
    expect(await hash(page)).toBe('#/help/timers');
    await expect.poll(() => inView(page.locator('#help-timers'))).toBe(true);
    await page.reload();
    await expect(page.getByTestId('help-screen')).toBeVisible();
    await expect.poll(() => inView(page.locator('#help-timers'))).toBe(true);
}

test('demo 1-3: g / opens Help, a section deep link survives reload, an overlay row opens its section', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
    const problems = [];
    page.on('pageerror', err => problems.push(err.stack));
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await blurEditor(page);

    await page.keyboard.press('g');
    await page.keyboard.press('/');
    expect(await hash(page)).toBe('#/help');
    await expect(page.getByTestId('help-screen')).toBeVisible();
    await expect(page.locator('.app-nav a[href="#/help"]')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.app-nav a[href="#/help"]')).toHaveAttribute('title', 'Help (g / · in a block: Alt+g /)');

    await openTimers(page);

    await blurEditor(page);
    await page.keyboard.press('?');
    const help = page.getByTestId('shortcut-help');
    await expect(help).toBeVisible();
    await expect(help).toContainText('g /');
    await help.getByRole('link', { name: /n e\s*Event/ }).click();
    await expect(help).toBeHidden();
    expect(await hash(page)).toBe('#/help/signifiers');
    await expect.poll(() => inView(page.locator('#help-signifiers'))).toBe(true);

    // A row for the section already open scrolls back to it and moves focus there.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.keyboard.press('?');
    await help.getByRole('link', { name: /n e\s*Event/ }).click();
    await expect.poll(() => inView(page.locator('#help-signifiers'))).toBe(true);
    await expect(page.locator('#help-signifiers')).toBeFocused();

    // Overlay rows are reachable by keyboard.
    await page.keyboard.press('?');
    await page.keyboard.press('Tab');
    await expect(help.getByRole('link').first()).toBeFocused();

    expect(problems).toEqual([]);
});

test('an unknown section opens Help at the top; the shortcuts section lists the registry', async ({ page }) => {
    await page.goto('/#/help/nope');
    await expect(page.getByTestId('help-screen')).toBeVisible();
    await expect(page.getByTestId('help-shortcuts')).toContainText('n m');
    await expect(page.getByTestId('help-shortcuts')).toContainText('Meditation timer');
});

test('demo 4: Help opens offline', async ({ page, context }) => {
    await loadControlled(page);
    await context.setOffline(true);
    await page.goto('/#/help/sync');
    await expect(page.getByTestId('help-screen')).toBeVisible();
    await expect(page.locator('#help-sync')).toBeVisible();
});

test('demo 5: Help through the phone navigation at 390px', async ({ page }) => {
    test.skip(!test.info().project.use.hasTouch, 'phone only');
    await page.goto('/#/tasks');
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Help' }).click();
    await expect(page.getByTestId('help-screen')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await openTimers(page);
});
