import { createClock } from './hlc.js';
import { newPage, newBlock, editRecord, deleteRecord, pageId } from './records.js';
import { getRecord, putRecord, blocksOfPage, getDeviceId } from './store.js';
import { pageHeading, orderAfter, sortBlocks, focusAfterDelete, keyAction, autosize, focusEditor } from './editor.js';

export function journalApp() {
    // Records live outside the reactive state: IndexedDB cannot clone Alpine proxies.
    const rows = new Map();
    let clock;
    let page;
    let wantedCaret = 'end';
    let lastKey = 0;

    function addRow(order, record = null) {
        const key = `k${++lastKey}`;
        rows.set(key, { record, order });
        return { key, text: record ? record.data.text : '' };
    }

    return {
        heading: pageHeading(new Date()),
        blocks: [],
        focusedKey: null,

        async init() {
            clock = createClock(await getDeviceId());
            const id = pageId(this.heading.title);
            page = await getRecord(id);
            const firstOpenOfDay = !page;
            if (firstOpenOfDay) {
                page = newPage({ title: this.heading.title, kind: 'journal', createdAt: new Date().toISOString() }, clock.tick());
                await putRecord(page);
            }
            const records = sortBlocks(await blocksOfPage(page.id));
            for (const record of records) clock.receive(record.hlc);
            this.blocks = records.map(record => addRow(record.data.order, record));
            if (this.blocks.length === 0) {
                const block = addRow(orderAfter([], -1));
                this.blocks.push(block);
                this.setFocus(block.key);
            }
        },

        setFocus(key, caret = 'end') {
            const previous = this.focusedKey;
            wantedCaret = caret;
            this.focusedKey = key;
            if (previous !== null && previous !== key) this.leave(previous);
        },

        // Runs when a block's textarea is inserted, in the same render pass, so keystrokes right after Enter are not lost.
        editorReady(textarea) {
            focusEditor(textarea, wantedCaret);
        },

        // An empty block that was never saved is dropped when focus moves on, unless it is the only one.
        leave(key) {
            this.flush(key);
            const row = rows.get(key);
            if (row && !row.record && this.blocks.length > 1) this.discard(key);
        },

        discard(key) {
            rows.delete(key);
            this.blocks = this.blocks.filter(block => block.key !== key);
        },

        flush(key, { force = false } = {}) {
            const row = rows.get(key);
            if (!row) return;
            const text = this.blocks.find(block => block.key === key).text;
            if (!row.record) {
                if (text === '' && !force) return;
                row.record = newBlock({ pageId: page.id, parentId: null, order: row.order, text, createdAt: new Date().toISOString() }, clock.tick());
            } else if (row.record.data.text !== text) {
                row.record = editRecord(row.record, { text }, clock.receive(row.record.hlc));
            } else {
                return;
            }
            putRecord(row.record);
        },

        // Saved on every input rather than debounced: IndexedDB writes started during unload are lost, so a
        // debounce would drop the last keystrokes of a reload straight after typing.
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
            }
        },

        insertBelow(block) {
            this.flush(block.key, { force: true });
            const index = this.blocks.findIndex(other => other.key === block.key);
            const orders = this.blocks.map(other => rows.get(other.key).order);
            const created = addRow(orderAfter(orders, index));
            this.blocks.splice(index + 1, 0, created);
            this.setFocus(created.key);
        },

        remove(block) {
            const { key } = block;
            const row = rows.get(key);
            const index = this.blocks.findIndex(other => other.key === key);
            const next = focusAfterDelete(this.blocks.map(other => other.key), key);
            if (next === null && !row.record) return;
            if (row.record) putRecord(deleteRecord(row.record, clock.receive(row.record.hlc)));
            this.discard(key);
            if (next === null) {
                const created = addRow(orderAfter([], -1));
                this.blocks.push(created);
                this.setFocus(created.key);
            } else {
                this.setFocus(next, index > 0 ? 'end' : 'start');
            }
        },
    };
}
