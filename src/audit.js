import { findLinks } from './signifiers.js';
import { pageId } from './records.js';

const byTitle = (a, b) => a.title.localeCompare(b.title);

// The link audit of SPEC §8.7 over every record, with titles as written:
//   orphans      named pages with no links in or out (a link to itself does not count)
//   emptyLinks   pages linked with [[ ]] that have no live blocks, with the titles of the pages that link them; a #tag page
//                is often empty by design, so a tag alone does not list it
//   suggestions  pairs of named pages that share 2 or more #tags and do not link each other
export function linkAudit(records) {
    const pages = new Map(records.filter(record => record.type === 'page' && !record.deleted).map(page => [page.id, page.data.title]));
    const kinds = new Map(records.filter(record => record.type === 'page' && !record.deleted).map(page => [page.id, page.data.kind]));
    const withBlocks = new Set();
    const out = new Map();
    const into = new Map();
    const bracketed = new Set();
    const tags = new Map();
    const written = new Map();
    for (const block of records) {
        if (block.type !== 'block' || block.deleted) continue;
        const from = block.data.pageId;
        if (pages.has(from)) withBlocks.add(from);
        for (const { title, start } of findLinks(block.data.text)) {
            const to = pageId(title);
            if (!written.has(to)) written.set(to, title);
            if (to !== from) {
                out.set(from, (out.get(from) ?? new Set()).add(to));
                into.set(to, (into.get(to) ?? new Set()).add(from));
            }
            if (block.data.text[start] === '#') tags.set(from, (tags.get(from) ?? new Set()).add(`#${title}`));
            else if (to !== from) bracketed.add(to);
        }
    }
    const named = [...pages].filter(([id]) => kinds.get(id) === 'named');
    const orphans = named.filter(([id]) => !out.get(id)?.size && !into.get(id)?.size).map(([, title]) => ({ title })).sort(byTitle);
    const emptyLinks = [...into]
        .filter(([id]) => bracketed.has(id) && !withBlocks.has(id))
        .map(([id, sources]) => ({ title: pages.get(id) ?? written.get(id), from: [...sources].map(source => pages.get(source) ?? source).sort() }))
        .sort(byTitle);
    const suggestions = [];
    for (const [idA, titleA] of named) {
        for (const [idB, titleB] of named) {
            if (titleA.toLowerCase() >= titleB.toLowerCase() || out.get(idA)?.has(idB) || out.get(idB)?.has(idA)) continue;
            const shared = [...(tags.get(idA) ?? [])].filter(tag => tags.get(idB)?.has(tag)).sort();
            if (shared.length >= 2) suggestions.push({ a: titleA, b: titleB, tags: shared });
        }
    }
    suggestions.sort((x, y) => x.a.localeCompare(y.a) || x.b.localeCompare(y.b));
    return { orphans, emptyLinks, suggestions };
}
