import { test, expect } from './fixtures.js';

async function seedPages(page) {
    await page.evaluate(async () => {
        const { putRecords } = await import('/src/store.js');
        const records = [];
        for (let index = 0; index < 65; index++) {
            const id = `page:example-${index}`;
            const hlc = `${String(Date.now() + 60000 + index).padStart(13, '0')}-0000-test`;
            records.push({ id, type: 'page', hlc, base: null, deleted: false, data: { title: `Example ${index}`, kind: 'named', createdAt: '2026-12-11T10:00:00.000Z' } });
            records.push({ id: `block-${index}`, type: 'block', hlc: `${String(Date.now() + 70000 + index).padStart(13, '0')}-0000-test`, base: null, deleted: false, data: { pageId: id, parentId: null, order: 'n', text: index === 64 ? 'genre:: fiction\n#books\nThe hidden body phrase' : `Body ${index}`, createdAt: '2026-12-11T10:00:00.000Z' } });
        }
        await putRecords(records);
    });
}

test('Pages lists recent pages, searches their title and text, and loads more while scrolling', async ({ page }) => {
    await page.goto('/');
    await seedPages(page);
    await page.goto('/#/pages');

    const list = page.getByTestId('pages-list');
    await expect(list.getByTestId('page-list-item')).toHaveCount(30);
    await expect(list.getByTestId('page-list-item').first()).toHaveText('Example 64');

    await page.getByTestId('pages-sentinel').scrollIntoViewIfNeeded();
    await expect.poll(() => list.getByTestId('page-list-item').count()).toBeGreaterThan(30);

    const search = page.getByTestId('pages-search');
    for (const query of ['Example 64', 'hidden body', '#books', 'genre:: fiction']) {
        await search.fill(query);
        await expect(list.getByTestId('page-list-item')).toHaveCount(1);
        await expect(list).toContainText('Example 64');
    }
});
