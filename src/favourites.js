import { pageId, pageKind, newPage } from './records.js';

export const favouriteId = id => 'favourite:' + id;

// The records to write to flip a page's star: a live favourite becomes a tombstone, anything else is made live
// (with the page record too, when it is missing or deleted).
export function planFavouriteToggle({ title, page, favourite, at }, tick) {
    const id = pageId(title);
    if (favourite && !favourite.deleted) return [{ ...favourite, hlc: tick(), base: favourite.hlc, deleted: true, data: {} }];
    const records = [];
    if (!page || page.deleted) {
        const data = { title, kind: pageKind(title), createdAt: at };
        records.push(page ? { ...page, hlc: tick(), base: page.hlc, deleted: false, data } : newPage(data, tick()));
    }
    const data = { pageId: id, at };
    records.push(favourite
        ? { ...favourite, hlc: tick(), base: favourite.hlc, deleted: false, data }
        : { id: favouriteId(id), type: 'favourite', hlc: tick(), base: null, deleted: false, data });
    return records;
}
