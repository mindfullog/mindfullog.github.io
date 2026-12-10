import { test, expect } from '@playwright/test';
import { today, texts, depths, reload, build, blockNamed, drag, textStart, undo, redo, seedDay, storedTexts, day, expandDay } from './helpers.js';

test('slice 02 demo: outline, move, drag, delete, undo, redo, multi-line markdown, reload', async ({ page }) => {
    const problems = [];
    page.on('console', msg => { if (msg.type() === 'error') problems.push(msg.text()); });
    page.on('pageerror', err => problems.push(err.message));
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    const block = name => blockNamed(page, name);
    const row = index => page.getByTestId('block').nth(index);

    await build(page, [['Project', 0], ['Design', 1], ['Wireframes', 1], ['Build', -2], ['Ship', 0], ['Notes', 0]]);
    expect(await texts(page)).toEqual(['Project', 'Design', 'Wireframes', 'Build', 'Ship', 'Notes']);
    expect(await depths(page)).toEqual([0, 1, 2, 0, 0, 0]);

    await block('Ship').click();
    await page.keyboard.press('Tab');
    expect(await depths(page)).toEqual([0, 1, 2, 0, 1, 0]);
    await page.keyboard.press('Shift+Tab');
    expect(await depths(page)).toEqual([0, 1, 2, 0, 0, 0]);

    await block('Notes').click();
    await page.keyboard.press('Alt+ArrowUp');
    expect(await texts(page)).toEqual(['Project', 'Design', 'Wireframes', 'Build', 'Notes', 'Ship']);

    await drag(page, row(5).getByTestId('drag-handle'), row(0), { x: await textStart(row(0)) + 60, y: 0.5 });
    expect(await texts(page)).toEqual(['Project', 'Ship', 'Design', 'Wireframes', 'Build', 'Notes']);
    expect(await depths(page)).toEqual([0, 1, 1, 2, 0, 0]);

    await block('Project').click();
    await page.locator('textarea').fill('');
    await page.keyboard.press('Backspace');
    expect(await texts(page)).toEqual(['Build', 'Notes']);
    await undo(page);
    expect(await texts(page)).toEqual(['', 'Ship', 'Design', 'Wireframes', 'Build', 'Notes']);
    expect(await depths(page)).toEqual([0, 1, 1, 2, 0, 0]);
    await redo(page);
    expect(await texts(page)).toEqual(['Build', 'Notes']);
    await undo(page);
    expect(await depths(page)).toEqual([0, 1, 1, 2, 0, 0]);

    await block('Notes').click();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await page.keyboard.type('**bold**');
    await page.keyboard.press('Shift+Enter');
    await page.keyboard.type('second line');
    await expect(page.getByTestId('block')).toHaveCount(7);

    await reload(page);
    await expect(page.getByTestId('block')).toHaveCount(7);
    expect(await depths(page)).toEqual([0, 1, 1, 2, 0, 0, 0]);
    expect(await storedTexts(page, today().title)).toEqual(['', '**bold**\nsecond line', 'Build', 'Design', 'Notes', 'Ship', 'Wireframes']);
    const multiline = row(6);
    await expect(multiline.locator('strong')).toHaveText('bold');
    expect(await multiline.evaluate(el => el.innerText.split('\n'))).toEqual(['bold', 'second line']);
    expect(problems).toEqual([]);
});

test('slice 02 demo: yesterday\'s page shows below today after scrolling down', async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 5, 14, 10, 0) });
    await page.goto('/');
    await expect(page.locator('textarea')).toBeFocused();
    await page.keyboard.type('written yesterday');
    await expect.poll(() => storedTexts(page, '2026-06-14')).toEqual(['written yesterday']);

    await page.clock.setFixedTime(new Date(2026, 5, 15, 10, 0));
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^15\/06\/2026/);
    const fillers = Array.from({ length: 60 }, (_, i) => `today ${i + 1}`);
    await seedDay(page, '2026-06-15', fillers, 1700000000000);
    await page.reload();
    await expect(page.getByTestId('block')).toHaveCount(fillers.length + 1);

    await page.mouse.wheel(0, 100000);
    await expandDay(page, '2026-06-14');
    await expect(day(page, '2026-06-14').getByRole('heading', { level: 2 })).toHaveText(/^14\/06\/2026/);
    await expect(day(page, '2026-06-14').getByTestId('block')).toHaveText('written yesterday');
});
