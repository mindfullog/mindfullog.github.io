import { allRecords } from './store.js';
import { scheduledOn, futureLog } from './views.js';
import { titleHref, pageHref } from './route.js';
import { focusAfterDelete } from './editor.js';
import { blockEditor } from './block-editor.js';
import { foldable } from './folds.js';
import * as session from './session.js';

// "Scheduled here": the blocks of other pages dated on the page `title`, edited with the same block editor as the Journal.
// With `year`, the month sections of that year's Future Log instead: each item also has its `month`.
// An edit is a new version of the block on its own page. The list is read again by `load()`, which a screen that stays in
// the document calls when it is shown again.
export function scheduledHere(title, { year = null } = {}) {
    let loads = 0;
    // Records live outside the reactive state: IndexedDB cannot clone Alpine proxies.
    let blocks = new Map();
    let pages = [];
    let loaded = false;

    return {
        ...blockEditor(),
        ...foldable('panel:scheduled'),
        items: [],

        init() {
            this.attach();
            this.load();
        },

        destroy() {
            this.flushFocused();
            session.unregister(this.focusHandle());
        },

        flushFocused() {
            if (this.focusedKey !== null) this.flush(this.focusedKey);
        },

        // Read from IndexedDB: writes made on the Journal are queued ahead of this read.
        async load() {
            const mine = ++loads;
            const [blockRecords, pageRecords] = await Promise.all([allRecords('block'), allRecords('page')]);
            await this.adopt([...blockRecords, ...pageRecords]);
            if (mine !== loads) return;
            blocks = new Map(blockRecords.map(record => [record.id, record]));
            pages = pageRecords;
            this.refresh();
            loaded = true;
        },

        entries() {
            return this.items;
        },

        // The 12 month sections of the Future Log, each with its items in order.
        sections() {
            return Array.from({ length: 12 }, (_, index) => {
                const month = `${year}-${String(index + 1).padStart(2, '0')}`;
                const name = new Date(year, index, 1).toLocaleString('en', { month: 'long' });
                return { month, name, href: pageHref(month), items: this.items.filter(item => item.month === month) };
            });
        },

        recordOf(key) {
            return blocks.get(key);
        },

        outlineOf(key) {
            const { pageId } = blocks.get(key).data;
            return [...blocks.values()].filter(record => !record.deleted && record.data.pageId === pageId);
        },

        stored(records) {
            records.forEach(record => blocks.set(record.id, record));
            this.syncOthers(records);
        },

        // The block being edited stays until focus leaves it, even when it no longer has the date.
        refresh() {
            const shown = new Map(this.items.map(item => [item.key, item]));
            const all = [...blocks.values()];
            const listed = year === null
                ? scheduledOn(all, pages, title, new Date(), this.focusedKey)
                : futureLog(all, pages, year, new Date(), this.focusedKey).months.flatMap(({ month, items }) => items.map(item => ({ ...item, month })));
            this.items = listed.map(({ block, page, month }) => {
                const item = shown.get(block.id) ?? { key: block.id };
                return Object.assign(item, {
                    month,
                    text: block.data.text,
                    dateOverride: block.data.dateOverride,
                    createdAt: block.data.createdAt,
                    title: page.data.title,
                    href: titleHref(page.data.title),
                });
            });
        },

        onViewDown(item, event) {
            if (event.target.closest('a, .date-chip')) return;
            event.preventDefault();
            this.setFocus(item.key);
        },

        onViewClick(item, event) {
            if (event.target.closest('.date-chip')) this.editDate(item.key);
        },

        leave(key) {
            this.flush(key);
            this.refresh();
        },

        onBlur(item) {
            this.closeCompletion();
            if (this.focusedKey === item.key && document.hasFocus()) this.release();
            else this.flush(item.key);
        },

        removed(next) {
            this.focusedKey = null;
            this.refresh();
            if (next !== null) this.setFocus(next);
        },

        show(records) {
            if (!loaded) return { target: null, fallback: null };
            const before = this.items.map(item => item.key);
            records = records.filter(record => record.type === 'block');
            records.forEach(record => blocks.set(record.id, record));
            this.refresh();
            const shown = new Set(this.items.map(item => item.key));
            const target = records.find(record => !record.deleted && shown.has(record.id))?.id ?? null;
            const lost = this.focusedKey !== null && !shown.has(this.focusedKey);
            const fallback = lost ? focusAfterDelete(before.filter(key => shown.has(key) || key === this.focusedKey), this.focusedKey) : null;
            return { target, fallback };
        },
    };
}
