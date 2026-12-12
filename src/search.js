import MiniSearch from '../vendor/minisearch.esm.js';
import { compare } from './hlc.js';
import { parse } from './signifiers.js';

// SPEC §8.14: an in-memory index over page titles and block text. `upsert(record)` takes any record in any order and
// keeps the newest version of each, so the load of the whole store and the writes made meanwhile can overlap.
//   pages(query, { limit })   [{ id, title }]           best first; every word of the query is a prefix, with typos allowed
//   blocks(query, { limit })  [{ id, pageId, text }]    the same for block text, which is the raw text of the block
export function createSearch() {
    const index = new MiniSearch({
        fields: ['title', 'text'],
        storeFields: ['type', 'title', 'pageId', 'raw'],
        searchOptions: { prefix: true, fuzzy: 0.2, combineWith: 'AND', boost: { title: 2 } },
    });
    const seen = new Map();

    function search(query, type, limit) {
        if (query.trim() === '') return [];
        return index.search(query, { filter: doc => doc.type === type }).slice(0, limit);
    }

    return {
        upsert(record) {
            if (record.type !== 'page' && record.type !== 'block') return;
            if (seen.has(record.id) && compare(seen.get(record.id), record.hlc) >= 0) return;
            if (index.has(record.id)) index.discard(record.id);
            seen.set(record.id, record.hlc);
            if (record.deleted) return;
            const { data } = record;
            index.add(record.type === 'page'
                ? { id: record.id, type: 'page', title: data.title }
                : { id: record.id, type: 'block', pageId: data.pageId, text: parse(data.text).rest, raw: data.text });
        },

        pages(query, { limit = 8 } = {}) {
            return search(query, 'page', limit).map(({ id, title }) => ({ id, title }));
        },

        blocks(query, { limit = 20 } = {}) {
            return search(query, 'block', limit).map(({ id, pageId, raw }) => ({ id, pageId, text: raw }));
        },
    };
}

// The index the app uses: filled by `buildSearch` when the app loads, and by `session.writer` on every write.
export const searchIndex = createSearch();

let markReady;
// Settles once the load of the whole store is in the index: on a phone, decrypting every record takes a while.
export const searchReady = new Promise(resolve => { markReady = resolve; });

export function buildSearch(records) {
    records.forEach(record => searchIndex.upsert(record));
    markReady();
}
