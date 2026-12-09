import { allRecords } from './store.js';
import { scheduledOn } from './views.js';
import { journalHref, pageHref } from './route.js';
import { focusAfterDelete } from './editor.js';
import { blockEditor } from './block-editor.js';
import * as session from './session.js';

// "Scheduled here": the blocks of other pages dated on the page `title`, edited with the same block editor as the Journal.
// An edit is a new version of the block on its own page. The list is read again by `load()`, which a screen that stays in
// the document calls when it is shown again.
export function scheduledHere(title) {
    let loads = 0;
    // Records live outside the reactive state: IndexedDB cannot clone Alpine proxies.
    let blocks = new Map();
    let pages = [];
    let loaded = false;

    return {
        ...blockEditor(),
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
            this.items = scheduledOn([...blocks.values()], pages, title, new Date(), this.focusedKey).map(({ block, page }) => {
                const item = shown.get(block.id) ?? { key: block.id };
                return Object.assign(item, {
                    text: block.data.text,
                    dateOverride: block.data.dateOverride,
                    title: page.data.title,
                    href: page.data.kind === 'journal' ? journalHref(page.data.title) : pageHref(page.data.title),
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
