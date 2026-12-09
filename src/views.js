import { visibleOrder } from './outline.js';
import { parse } from './signifiers.js';

const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// Journal days come first, newest first; every other page follows by title.
function comparePages(a, b) {
    const aJournal = a.data.kind === 'journal';
    if (aJournal !== (b.data.kind === 'journal')) return aJournal ? -1 : 1;
    return aJournal ? compare(b.data.title, a.data.title) : compare(a.id, b.id);
}

// Every live task block (signifier `.`) on a live page, as { block, page }, ordered by page and then by outline order.
// The block `keep` stays listed while it is being edited, even when its text no longer makes it an open task.
export function openTasks(blocks, pages, keep = null) {
    const byPage = new Map();
    for (const block of blocks) {
        if (block.deleted) continue;
        if (!byPage.has(block.data.pageId)) byPage.set(block.data.pageId, []);
        byPage.get(block.data.pageId).push(block);
    }
    return pages
        .filter(page => !page.deleted)
        .sort(comparePages)
        .flatMap(page => {
            const own = byPage.get(page.id) ?? [];
            const byId = new Map(own.map(block => [block.id, block]));
            return visibleOrder(own)
                .map(({ id }) => byId.get(id))
                .filter(block => block.id === keep || parse(block.data.text).signifier === '.')
                .map(block => ({ block, page }));
        });
}
