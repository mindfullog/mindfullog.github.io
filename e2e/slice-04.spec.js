import { test, expect, setUpVault } from './fixtures.js';
import { readFile } from 'node:fs/promises';
import { unzipSync, zipSync, strFromU8, strToU8 } from '../vendor/fflate.esm.js';
import { today, build, seedDay, reload } from './helpers.js';

const allRecords = page => page.evaluate(async () => {
    const { allRecords } = await import('/src/store.js');
    return allRecords();
});

async function exportZip(page) {
    await page.goto('/#/settings');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export').click()]);
    expect(download.suggestedFilename()).toMatch(/^mindfullog-export-\d{4}-\d{2}-\d{2}-\d{4}\.zip$/);
    return readFile(await download.path());
}

async function importZip(page, bytes) {
    await page.goto('/#/settings');
    await setUpVault(page);
    await page.getByTestId('import').setInputFiles({ name: 'export.zip', mimeType: 'application/zip', buffer: Buffer.from(bytes) });
}

test('slice 04 demo: export is readable outlines, import restores every block, a corrupted zip writes nothing', async ({ page, browser }) => {
    const { title } = today();
    await page.goto('/');
    await seedDay(page, '2026-01-05', ['old note', '. old task'], 1767600000000);
    await expect(page.locator('textarea')).toBeFocused();
    await build(page, [['pay tax', 0], ['collect form', 1], ['deep', 1], ['back at root', -2]]);
    await reload(page);

    // 1. The export unzips to readable outlines.
    const zip = await exportZip(page);
    const files = Object.fromEntries(Object.entries(unzipSync(new Uint8Array(zip))).map(([path, data]) => [path, strFromU8(data)]));
    expect(Object.keys(files).sort()).toEqual([`journal/${title.slice(0, 4)}/${title}.md`, 'journal/2026/2026-01-05.md', 'manifest.json'].sort());
    const outline = files[`journal/${title.slice(0, 4)}/${title}.md`].split('\n').filter(line => line.includes('<!-- mfl')).map(line => line.replace(/ <!-- mfl .* -->$/, ''));
    expect(outline).toEqual(['- pay tax', '  - collect form', '    - deep', '- back at root']);
    expect(JSON.parse(files['manifest.json']).format).toBe(1);

    const original = (await allRecords(page)).filter(record => !record.deleted);

    // 3. A fresh profile gets every page and block back.
    const fresh = await browser.newContext();
    const other = await fresh.newPage();
    await importZip(other, zip);
    await expect(other.getByTestId('data-message')).toHaveText(/Imported \d+ records/);
    const restored = new Map((await allRecords(other)).map(record => [record.id, record]));
    for (const record of original) {
        if (record.type === 'block') expect(restored.get(record.id)).toEqual(record);
        else if (record.type === 'page') expect(restored.get(record.id)?.data).toMatchObject({ title: record.data.title, kind: record.data.kind });
    }
    await other.goto('/');
    await expect(other.getByTestId('block').first()).toBeVisible();
    const todayRows = other.locator(`[data-testid=day][data-title="${title}"]`).getByTestId('block');
    await expect(todayRows).toHaveCount(5);
    expect(await todayRows.evaluateAll(rows => rows.map(row => [Number(row.dataset.depth), row.textContent.trim()]))).toEqual([[0, 'pay tax'], [1, 'collect form'], [2, 'deep'], [0, 'back at root'], [0, '']]);

    // 4. A corrupted zip lists errors and writes nothing.
    const before = await allRecords(other);
    const broken = { ...files, [`journal/${title.slice(0, 4)}/${title}.md`]: files[`journal/${title.slice(0, 4)}/${title}.md`].replace(/ <!-- mfl \{[^\n]*?\} -->/, '') };
    broken['journal/2026/2026-01-05.md'] = broken['journal/2026/2026-01-05.md'].replace('"journal"', 'journal');
    await importZip(other, zipSync(Object.fromEntries(Object.entries(broken).map(([path, text]) => [path, strToU8(text)]))));
    const errors = other.getByTestId('import-errors');
    await expect(errors).toContainText('Nothing was written');
    await expect(errors.getByRole('listitem')).toHaveCount(2);
    await importZip(other, strToU8('not a zip'));
    await expect(errors).toContainText('Not a zip file');
    expect(await allRecords(other)).toEqual(before);
    await fresh.close();
});

test('Settings is reachable from the nav', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Settings' }).click();
    await expect(page.getByTestId('settings-screen')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Data' })).toBeVisible();
});
