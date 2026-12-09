import { createClock, compare } from './hlc.js';
import { newPage, newBlock, editRecord, deleteRecord, pageId, ulid } from './records.js';
import { getRecord, putRecord, blocksOfPage, getDeviceId } from './store.js';
import { renderMarkdown } from './markdown.js';
import { pageHeading, orderAfter, focusAfterDelete, keyAction, autosize, focusEditor, gutterTime, restoreCaret } from './editor.js';
import { visibleOrder, indent, outdent, placeAfter, moveUp, moveDown, descendantIds, dropAt } from './outline.js';
import { attachDrag } from './drag.js';

// One clock for every page on screen, so records written on different pages never reuse a timestamp.
let sharedClock;

// The page that has the focused block: taking focus on another page releases it.
let active = null;

export function journalApp(day = { ...pageHeading(new Date()), today: true }) {
    // Records live outside the reactive state: IndexedDB cannot clone Alpine proxies.
    const rows = new Map();
    let clock;
    let page;
    let wantedCaret = 'end';
    let lastKey = 0;
    let handle;
    const failed = new Set();

    function addRow({ order, parentId }, record = null) {
        const key = `k${++lastKey}`;
        rows.set(key, { id: record ? record.id : ulid(), record, parentId, order });
        return { key, text: record ? record.data.text : '', time: record ? gutterTime(record.data.createdAt) : '', depth: 0 };
    }

    function outlineInput() {
        return [...rows.values()].map(row => ({ id: row.id, hlc: row.record ? row.record.hlc : '', deleted: false, data: { parentId: row.parentId, order: row.order } }));
    }

    return {
        heading: { title: day.title, weekday: day.weekday },
        isToday: Boolean(day.today),
        blocks: [],
        focusedKey: null,
        saveError: false,

        async init() {
            sharedClock ??= getDeviceId().then(createClock);
            clock = await sharedClock;
            const self = this;
            handle = { release() { self.release(); } };
            const id = pageId(this.heading.title);
            page = await getRecord(id);
            const records = await blocksOfPage(id);
            const known = [page, ...records].filter(Boolean).map(record => record.hlc);
            if (known.length > 0) clock.receive(known.reduce((a, b) => (compare(a, b) >= 0 ? a : b)));
            if (!page) {
                page = newPage({ title: this.heading.title, kind: 'journal', createdAt: new Date().toISOString() }, clock.tick());
                this.save(page);
            }
            window.addEventListener('pagehide', () => this.flushFocused());
            document.addEventListener('visibilitychange', () => {
                if (document.hidden) this.flushFocused();
            });
            attachDrag(this.$root, (from, to, position) => this.dropPlan(from, to, position) !== null, (from, to, position) => this.drop(from, to, position));
            this.blocks = records.map(record => addRow(record.data, record));
            this.refresh();
            if (this.blocks.length === 0) {
                const block = addRow({ order: orderAfter([], -1), parentId: null });
                this.blocks.push(block);
                if (this.isToday) this.setFocus(block.key);
            }
            this.$dispatch('page-ready');
        },

        refresh() {
            const byKey = new Map(this.blocks.map(block => [block.key, block]));
            const keyById = new Map([...rows].map(([key, row]) => [row.id, key]));
            this.blocks = visibleOrder(outlineInput()).map(({ id, depth }) => {
                const block = byKey.get(keyById.get(id));
                block.depth = depth;
                return block;
            });
        },

        render(text) {
            return renderMarkdown(text);
        },

        // A click on a link inside a rendered block follows it; anywhere else starts editing.
        onViewClick(block, event) {
            if (!event.target.closest('a')) this.setFocus(block.key);
        },

        // Writes in flight are not awaited by the editor, so a failure is shown instead of thrown.
        save(record) {
            putRecord(record)
                .then(() => failed.delete(record.id), () => failed.add(record.id))
                .then(() => { this.saveError = failed.size > 0; });
        },

        // Another page took focus: tidy up like a move to another block, and show every block rendered again.
        release() {
            const key = this.focusedKey;
            this.focusedKey = null;
            if (key !== null) this.leave(key);
        },

        setFocus(key, caret = 'end', { tidy = true } = {}) {
            if (active && active !== handle) active.release();
            active = handle;
            const previous = this.focusedKey;
            wantedCaret = caret;
            this.focusedKey = key;
            if (tidy && previous !== null && previous !== key) this.leave(previous);
        },

        // Runs when a block's textarea is inserted, in the same render pass, so keystrokes right after Enter are not lost.
        editorReady(textarea) {
            focusEditor(textarea, wantedCaret);
        },

        // An empty block is dropped when focus moves on, unless it is the only one. A saved one is deleted too.
        leave(key) {
            const row = rows.get(key);
            if (!row) return;
            const index = this.blocks.findIndex(block => block.key === key);
            const hasChildren = this.blocks[index + 1]?.depth > this.blocks[index].depth;
            if (this.blocks.length > 1 && !hasChildren && this.blocks[index].text === '') {
                if (row.record) this.save(deleteRecord(row.record, clock.tick()));
                this.discard(key);
            } else {
                this.flush(key);
            }
        },

        flushFocused() {
            if (this.focusedKey !== null) this.flush(this.focusedKey);
        },

        discard(key) {
            rows.delete(key);
            this.blocks = this.blocks.filter(block => block.key !== key);
        },

        flush(key, { force = false } = {}) {
            const row = rows.get(key);
            if (!row) return;
            const block = this.blocks.find(other => other.key === key);
            const text = block.text;
            if (!row.record) {
                if (text === '' && !force) return;
                row.record = newBlock({ id: row.id, pageId: page.id, parentId: row.parentId, order: row.order, text, createdAt: new Date().toISOString() }, clock.tick());
                block.time = gutterTime(row.record.data.createdAt);
            } else if (row.record.data.text !== text) {
                row.record = editRecord(row.record, { text }, clock.tick());
            } else {
                return;
            }
            this.save(row.record);
        },

        // Saved on every input rather than debounced: IndexedDB writes started during unload are lost, so a
        // debounce would drop the last keystrokes of a reload straight after typing. Blur and pagehide flush as well.
        onInput(block, event) {
            block.text = event.target.value;
            autosize(event.target);
            this.flush(block.key);
        },

        onKeydown(block, event) {
            const action = keyAction(event, event.target.value);
            if (action === 'newBlock') {
                event.preventDefault();
                this.insertBelow(block);
            } else if (action === 'deleteBlock') {
                event.preventDefault();
                this.remove(block);
            } else if (action === 'indent' || action === 'outdent' || action === 'moveUp' || action === 'moveDown') {
                event.preventDefault();
                const place = { indent, outdent, moveUp, moveDown }[action];
                this.move(block, place(outlineInput(), rows.get(block.key).id), event.target);
            }
        },

        insertBelow(block) {
            this.flush(block.key, { force: true });
            const created = addRow(placeAfter(outlineInput(), rows.get(block.key).id));
            this.blocks.push(created);
            this.refresh();
            this.setFocus(created.key, 'end', { tidy: false });
        },

        move(block, to, textarea) {
            if (!to) return;
            const row = rows.get(block.key);
            const { selectionStart, selectionEnd } = textarea;
            row.parentId = to.parentId;
            row.order = to.order;
            if (row.record) {
                row.record = editRecord(row.record, to, clock.tick());
                this.save(row.record);
            }
            this.refresh();
            queueMicrotask(() => restoreCaret(this.$root.querySelector(`[data-key="${block.key}"] textarea`), selectionStart, selectionEnd));
        },

        dropPlan(fromKey, toKey, position) {
            return dropAt(outlineInput(), rows.get(fromKey).id, rows.get(toKey).id, position);
        },

        drop(fromKey, toKey, position) {
            const to = this.dropPlan(fromKey, toKey, position);
            if (!to) return;
            const row = rows.get(fromKey);
            row.parentId = to.parentId;
            row.order = to.order;
            if (row.record) {
                row.record = editRecord(row.record, to, clock.tick());
                this.save(row.record);
            }
            this.refresh();
        },

        remove(block) {
            const { key } = block;
            const row = rows.get(key);
            const index = this.blocks.findIndex(other => other.key === key);
            const keyById = new Map([...rows].map(([otherKey, other]) => [other.id, otherKey]));
            const doomed = new Set([key, ...descendantIds(outlineInput(), row.id).map(id => keyById.get(id))]);
            const next = focusAfterDelete(this.blocks.map(other => other.key).filter(other => other === key || !doomed.has(other)), key);
            if (next === null && !row.record) return;
            for (const doomedKey of doomed) {
                const doomedRow = rows.get(doomedKey);
                if (doomedRow.record) this.save(deleteRecord(doomedRow.record, clock.tick()));
                this.discard(doomedKey);
            }
            if (next === null) {
                const created = addRow({ order: orderAfter([], -1), parentId: null });
                this.blocks.push(created);
                this.setFocus(created.key);
            } else {
                this.setFocus(next, index > 0 ? 'end' : 'start');
            }
        },
    };
}
