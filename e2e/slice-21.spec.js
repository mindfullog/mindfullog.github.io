import { test, expect } from './fixtures.js';
import { today, seedDay, storedTexts } from './helpers.js';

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
    }

    await goTo(page, '#/pages');
    await expect(page.getByTestId('pages-list')).toBeVisible();
    await page.goBack();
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
    for (const group of ['Go', 'New', 'Editor', 'Global']) await expect(help(page).getByLabel(group, { exact: true })).toBeVisible();
    await expect(help(page).getByLabel('Go', { exact: true })).toContainText('Calendar');
    await expect(help(page).getByLabel('Go', { exact: true }).locator('li')).toHaveCount(9);
    await expect(help(page).getByLabel('New', { exact: true }).locator('li')).toHaveCount(10);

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
        await expect(nav.getByRole('link', { name: label })).toHaveAttribute('title', `${label} (g ${key} · in a block: Alt+g ${key})`);
    }
});

const field = page => page.locator('textarea.block-text');
const todayDay = page => page.getByTestId('day').first();

test('n t adds a task block at the end of today from another screen', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
    const problems = [];
    page.on('pageerror', err => problems.push(err.stack));
    await page.goto('/');
    await expect(field(page)).toBeFocused();
    await goTo(page, '#/pages');
    await expect(page.getByTestId('pages-list')).toBeVisible();
    await blurEditor(page);

    await page.keyboard.press('n');
    await expect(overlay(page)).toBeVisible();
    await expect(overlay(page)).toContainText('Priority task');
    await page.keyboard.press('t');
    await expect(overlay(page)).toBeHidden();
    expect(await hash(page)).toBe('#/');
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveValue('. ');
    await page.keyboard.type('buy milk');
    await page.keyboard.press('Escape');
    await expect.poll(() => storedTexts(page, today().title)).toEqual(['. buy milk']);

    for (const [key, text] of [['e', 'o '], ['p', '* . '], ['n', '- '], ['i', '! '], ['s', '< ']]) {
        await blurEditor(page);
        await page.keyboard.press('n');
        await page.keyboard.press(key);
        await expect(field(page)).toHaveValue(text);
        expect(await field(page).evaluate(el => el.selectionStart)).toBe(text.length);
    }
    await blurEditor(page);
    await expect(todayDay(page).getByTestId('block')).toHaveCount(6);
    await expect.poll(() => storedTexts(page, today().title)).toEqual(['* . ', '- ', '. buy milk', '! ', '< ', 'o '].sort());
    expect(problems).toEqual([]);
});

test('n works on an empty page and from an earlier day', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
    await page.goto('/');
    await expect(field(page)).toBeFocused();
    await blurEditor(page);
    await page.keyboard.press('n');
    await page.keyboard.press('n');
    await expect(todayDay(page).getByTestId('block')).toHaveCount(1);
    await expect(field(page)).toHaveValue('- ');

    await seedDay(page, '2026-01-05', ['. old'], 1700000000000);
    await goTo(page, '#/journal/2026-01-05');
    await page.waitForTimeout(300);
    await blurEditor(page);
    await page.keyboard.press('n');
    await page.keyboard.press('t');
    expect(await hash(page)).toBe('#/');
    await expect(field(page)).toHaveValue('. ');
    await expect(todayDay(page).getByTestId('block')).toHaveCount(2);
    await expect(todayDay(page).locator('textarea')).toBeFocused();
});

test('n h opens the habit completion', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
    await page.goto('/');
    await expect(field(page)).toBeFocused();
    await page.evaluate(async () => {
        const { putRecord } = await import('/src/store.js');
        const id = 'page:habits/walk';
        await putRecord({ id, type: 'page', hlc: '0000000001000-0000-seed', base: null, deleted: false, data: { title: 'habits/walk', kind: 'named', createdAt: '2026-12-09T09:00:00.000Z' } });
        await putRecord({ id: 'B-walk', type: 'block', hlc: '0000000002000-0000-seed', base: null, deleted: false, data: { pageId: id, parentId: null, order: 'n', text: 'type:: boolean', createdAt: '2026-12-09T09:00:00.000Z' } });
    });
    await page.reload();
    await expect(field(page)).toBeFocused();
    await blurEditor(page);
    await page.keyboard.press('n');
    await page.keyboard.press('h');
    await expect(field(page)).toHaveValue('= ');
    await expect(page.getByTestId('completion')).toBeVisible();
    await expect(page.getByTestId('completion')).toContainText('walk');
});

test('n f and n m prefill the timer commands with the popup open; Enter starts, Esc does not', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
    const problems = [];
    page.on('pageerror', err => problems.push(err.stack));
    await page.goto('/');
    await expect(field(page)).toBeFocused();
    await blurEditor(page);
    const timer = todayDay(page).getByTestId('timer');
    const popup = page.getByTestId('completion');

    await page.keyboard.press('n');
    await page.keyboard.press('f');
    await expect(field(page)).toHaveValue('/pomo ');
    await expect(popup).toBeVisible();
    await page.keyboard.type('20 write');
    await expect(popup).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(timer).toHaveCount(1);
    await expect(timer).toHaveAttribute('data-kind', 'pomodoro');
    await expect(timer.getByTestId('timer-label')).toHaveText('write');
    await expect(timer.getByTestId('timer-remaining')).toHaveText(/^(20:00|19:5\d)$/);

    await blurEditor(page);
    await page.keyboard.press('n');
    await page.keyboard.press('m');
    await expect(field(page).last()).toHaveValue('/med ');
    await expect(popup).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(timer).toHaveCount(2);
    await expect(timer.nth(1)).toHaveAttribute('data-kind', 'meditation');
    await expect(timer.nth(1).getByTestId('timer-remaining')).toHaveText(/^(10:00|9:5\d)$/);

    await blurEditor(page);
    await page.keyboard.press('n');
    await page.keyboard.press('f');
    await expect(popup).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(popup).toBeHidden();
    await expect(timer).toHaveCount(2);
    expect(problems).toEqual([]);
});

async function goAndNew(page) {
    await page.goto('/');
    await expect(field(page)).toBeFocused();
    await goTo(page, '#/pages');
    await expect(page.getByTestId('pages-list')).toBeVisible();
    await blurEditor(page);

    // Step 1: g c opens the Calendar, then every other go sequence opens its screen.
    await page.keyboard.press('g');
    await page.keyboard.press('c');
    await expect(page.getByTestId('calendar-screen')).toBeVisible();
    for (const [key, expected] of [['f', '#/future'], ['h', '#/habits'], ['s', '#/settings'], ['t', '#/tasks'], ['p', '#/pages'], ['j', '#/']]) {
        await page.keyboard.press('g');
        await page.keyboard.press(key);
        await expect.poll(() => hash(page)).toBe(expected);
    }
    await blurEditor(page);

    // Step 2: n t adds a task as the last block of today's page with the caret after it.
    await page.keyboard.press('n');
    await page.keyboard.press('t');
    await expect(field(page)).toHaveValue('. ');
    expect(await field(page).evaluate(el => el.selectionStart)).toBe(2);
    await page.keyboard.type('buy milk');
    await page.keyboard.press('Escape');
    await expect.poll(() => storedTexts(page, today().title)).toEqual(['. buy milk']);

    // Step 3: each other kind starts with its signifier.
    for (const [key, text] of [['e', 'o '], ['p', '* . '], ['n', '- '], ['i', '! '], ['h', '= '], ['s', '< ']]) {
        await blurEditor(page);
        await page.keyboard.press('n');
        await page.keyboard.press(key);
        await expect(field(page)).toHaveValue(text);
    }
    await blurEditor(page);
    await expect.poll(() => storedTexts(page, today().title)).toEqual(['. buy milk', 'o ', '* . ', '- ', '! ', '= ', '< '].sort());
}

for (const width of [390, 1280]) {
    test(`demo steps 1-3 at ${width}px`, async ({ page }) => {
        test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
        const problems = [];
        page.on('pageerror', err => problems.push(err.stack));
        await page.setViewportSize({ width, height: 800 });
        await goAndNew(page);
        expect(problems).toEqual([]);
    });
}

test('demo steps 1-8 in one flow', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
    const problems = [];
    page.on('pageerror', err => problems.push(err.stack));
    await goAndNew(page);

    // Step 4: n f prefills /pomo with the popup open; "20 write" and Enter run a 20-minute pomodoro.
    await page.keyboard.press('n');
    await page.keyboard.press('f');
    await expect(field(page).last()).toHaveValue('/pomo ');
    await expect(page.getByTestId('completion')).toBeVisible();
    await page.keyboard.type('20 write');
    await page.keyboard.press('Enter');
    const timer = todayDay(page).getByTestId('timer');
    await expect(timer).toHaveCount(1);
    await expect(timer).toHaveAttribute('data-kind', 'pomodoro');
    await expect(timer.getByTestId('timer-remaining')).toHaveText(/^(20:00|19:5\d)$/);

    // Step 5: g alone times out after 5 seconds and c then does nothing.
    await blurEditor(page);
    const before = await hash(page);
    await page.keyboard.press('g');
    await expect(overlay(page)).toBeVisible();
    await page.waitForTimeout(5000);
    await expect(overlay(page)).toBeHidden();
    await page.keyboard.press('c');
    expect(await hash(page)).toBe(before);

    // Step 6: ? lists every group and Esc closes it.
    await page.keyboard.press('Shift+?');
    await expect(help(page)).toBeVisible();
    for (const group of ['Go', 'New', 'Editor', 'Global']) await expect(help(page).getByLabel(group, { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(help(page)).toBeHidden();

    // Step 7: in a block, gn? is typed as text and opens nothing.
    await field(page).last().click();
    await page.keyboard.type('gn?');
    await expect(field(page).last()).toHaveValue(/gn\?$/);
    await expect(overlay(page)).toBeHidden();
    await expect(help(page)).toBeHidden();

    // Step 8: the Calendar sidebar item's tooltip.
    const calendar = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Calendar' });
    await calendar.hover();
    await expect(calendar).toHaveAttribute('title', 'Calendar (g c · in a block: Alt+g c)');
    expect(problems).toEqual([]);
});

const inHelp = page => page.evaluate(() => Boolean(document.activeElement?.closest('[data-testid=shortcut-help]')));

test('help overlay returns focus, keeps Tab inside, and yields to Cmd+K; clicks inside the panel do not close it', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
    await page.goto('/');
    await expect(field(page)).toBeFocused();
    const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Tasks' });
    await link.focus();
    await page.keyboard.press('Shift+?');
    await expect(help(page)).toBeVisible();
    for (let presses = 0; presses < 4; presses++) {
        await page.keyboard.press('Tab');
        expect(await inHelp(page)).toBe(true);
    }
    await page.keyboard.press('Shift+Tab');
    expect(await inHelp(page)).toBe(true);

    await help(page).getByRole('heading', { name: 'Go' }).click();
    await expect(help(page)).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(help(page)).toBeHidden();
    await expect(link).toBeFocused();

    await page.keyboard.press('Shift+?');
    await expect(help(page)).toBeVisible();
    await page.keyboard.press('ControlOrMeta+k');
    await expect(help(page)).toBeHidden();
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible();
});

test('a sequence is cancelled when an overlay opens in the middle of it', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
    await page.goto('/');
    await expect(field(page)).toBeFocused();
    await blurEditor(page);
    await page.keyboard.press('g');
    await expect(overlay(page)).toBeVisible();
    await overlay(page).getByText('Calendar').click();
    await expect(overlay(page)).toBeVisible();
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible();
    await expect(overlay(page)).toBeHidden();
    await page.keyboard.type('c');
    await expect(page.getByRole('combobox')).toHaveValue('c');
    expect(await hash(page)).not.toBe('#/calendar');
});

test('n works before today has loaded its blocks', async ({ page }) => {
    test.skip(test.info().project.use.hasTouch, 'physical keyboard only');
    await page.goto('/');
    await expect(field(page)).toBeFocused();
    const problems = [];
    page.on('pageerror', err => problems.push(err.stack));
    await page.addInitScript(() => {
        document.addEventListener('alpine:initialized', () => window.dispatchEvent(new CustomEvent('new-entry', { detail: { text: '. ' } })));
    });
    await page.reload();
    await expect(field(page)).toHaveValue('. ');
    await expect(field(page)).toBeFocused();
    expect(problems).toEqual([]);
});
