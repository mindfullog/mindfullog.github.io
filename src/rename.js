import { pageId, pageKind, newPage, editRecord, deleteRecord } from './records.js';
import { favouriteId } from './favourites.js';
import { findLinks } from './signifiers.js';

// A title that `#title` can carry without brackets; any other title is written `#[[title]]`.
const BARE_TAG = /^(?:\p{L}[\p{L}\p{N}_-]*(?:\/[\p{L}\p{N}_-]+)*|\p{N}[\p{L}\p{N}_-]*)$/u;

// The text with every link to the page `from` pointing at `to`, each keeping its form: [[..]], #.. or #[[..]].
export function rewriteLinks(text, from, to) {
    const target = pageId(from);
    let out = '';
    let at = 0;
    for (const { title, start, end } of findLinks(text)) {
        if (pageId(title) !== target) continue;
        const written = text.slice(start, end);
        const bareTag = !written.startsWith('#[[') && BARE_TAG.test(to);
        out += text.slice(at, start) + (written.startsWith('[[') ? `[[${to}]]` : bareTag ? `#${to}` : `#[[${to}]]`);
        at = end;
    }
    return out + text.slice(at);
}

// The records that rename the named page `from` to `to`, as [before, after] pairs for one undo step: a new page record,
// each block moved to it, links rewritten in every block's text, and the old page deleted. { error } when it cannot be done.
export function planRename({ pages, blocks, favourites = [], from, to, tick }) {
    const oldId = pageId(from);
    const old = pages.find(page => page.id === oldId && !page.deleted);
    if (old?.data.kind !== 'named') return { error: 'Only named pages can be renamed.' };
    const title = to.replace(/\s+/g, ' ').trim();
    if (title === '') return { error: 'The title is empty.' };
    if (/[[\]]/.test(title)) return { error: 'A title cannot contain [ or ].' };
    if (pageKind(title) !== 'named') return { error: 'That title belongs to a journal page; a renamed page must stay a named page.' };
    const newId = pageId(title);
    const sameId = newId === oldId;
    if (sameId && title === old.data.title) return { error: 'A page with that title already exists.' };
    const taken = sameId ? null : pages.find(page => page.id === newId);
    if (taken && !taken.deleted) return { error: 'A page with that title already exists.' };

    const data = { title, kind: 'named', createdAt: old.data.createdAt };
    const created = sameId ? editRecord(old, { title }, tick()) : taken ? { ...taken, hlc: tick(), base: taken.hlc, deleted: false, data } : newPage(data, tick());
    const changes = [[sameId ? old : taken ?? null, created]];
    for (const block of blocks) {
        if (block.deleted) continue;
        const moved = !sameId && block.data.pageId === oldId;
        const text = rewriteLinks(block.data.text, from, title);
        if (moved || text !== block.data.text) changes.push([block, editRecord(block, { text, ...(moved && { pageId: newId }) }, tick())]);
    }
    if (!sameId) changes.push([old, deleteRecord(old, tick())]);
    const star = favourites.find(favourite => favourite.id === favouriteId(oldId) && !favourite.deleted);
    if (star && !sameId) {
        const target = favourites.find(favourite => favourite.id === favouriteId(newId));
        const moved = { ...star.data, pageId: newId };
        changes.push([star, deleteRecord(star, tick())]);
        changes.push([target ?? null, target ? { ...target, hlc: tick(), base: target.hlc, deleted: false, data: moved } : { id: favouriteId(newId), type: 'favourite', hlc: tick(), base: null, deleted: false, data: moved }]);
    }
    return { changes };
}
