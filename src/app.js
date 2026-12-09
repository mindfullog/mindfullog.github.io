import { createClock, compare } from './hlc.js';
import { newPage, newBlock, editRecord, deleteRecord, pageId, ulid } from './records.js';
import { getRecord, putRecord, blocksOfPage, getDeviceId } from './store.js';
import { renderMarkdown } from './markdown.js';
import { parse, withSignifier, toggleTask, openSubtasks, GLYPHS, PRIORITY_GLYPH } from './signifiers.js';
import { orderAfter, focusAfterDelete, keyAction, autosize, focusEditor, gutterTime, restoreCaret, detectTrigger, suggest, accept, completionKey, moveSelection, caretPlacement } from './editor.js';
import { visibleOrder, indent, outdent, placeAfter, moveUp, moveDown, descendantIds, dropAt } from './outline.js';
import { attachDrag } from './drag.js';
import { createHistory, change } from './undo.js';

// One clock for every page on screen, so records written on different pages never reuse a timestamp.
let sharedClock;

// The page that has the focused block: taking focus on another page releases it.
let active = null;

// One undo stack for the session, across every page on screen. `latest` holds the newest version of every record
// written this session, deleted ones included, because undo builds its new versions from them.
const history = createHistory();
const latest = new Map();
const pages = new Set();

// Undo and redo write records that may belong to any page: each page shows the ones it owns, and focus goes to a block that came back.
function applyHistory(records) {
    if (!records) return;
    const shown = [...pages].map(handle => ({ handle, ...handle.show(records) }));
    const pick = shown.find(result => result.target) ?? shown.find(result => result.fallback);
    if (pick) pick.handle.focusOn(pick.target ?? pick.fallback);
}

export function journalApp(day) {
    // Records live outside the reactive state: IndexedDB cannot clone Alpine proxies.
    const rows = new Map();
    let clock;
    let page;
    let wantedCaret = 'end';
    let lastKey = 0;
    let handle;
    // Where the trigger was when Escape closed the popup: it stays closed until that trigger is gone.
    let dismissed = null;
    const failed = new Set();

    function addRow({ order, parentId }, record = null) {
        const key = `k${++lastKey}`;
        rows.set(key, { id: record ? record.id : ulid(), record, parentId, order });
        return { key, text: record ? record.data.text : '', time: record ? gutterTime(record.data.createdAt) : '', depth: 0 };
    }

    function outlineInput() {
        return [...rows.values()].map(row => ({ id: row.id, hlc: row.record ? row.record.hlc : '', deleted: false, data: { parentId: row.parentId, order: row.order } }));
    }

    // The outline with the text on screen, which for the focused block is ahead of its record.
    function textedOutline(blocks) {
        const textOf = new Map(blocks.map(block => [block.key, block.text]));
        return [...rows].map(([key, row]) => ({ id: row.id, hlc: row.record ? row.record.hlc : '', deleted: false, data: { parentId: row.parentId, order: row.order, text: textOf.get(key) ?? '' } }));
    }

    return {
        heading: { title: day.title, weekday: day.weekday },
        isToday: Boolean(day.today),
        blocks: [],
        focusedKey: null,
        saveError: false,
        completion: null,

        async init() {
            sharedClock ??= getDeviceId().then(createClock);
            clock = await sharedClock;
            handle = {
                release: () => this.release(),
                show: records => this.show(records),
                focusOn: key => this.focusOn(key),
            };
            const id = pageId(this.heading.title);
            page = await getRecord(id);
            const records = await blocksOfPage(id);
            const known = [page, ...records].filter(Boolean).map(record => record.hlc);
            records.forEach(record => latest.set(record.id, record));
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
            pages.add(handle);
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
            return renderMarkdown(parse(text).rest);
        },

        signifier(text) {
            return parse(text).signifier;
        },

        glyph(text) {
            const { signifier, priority } = parse(text);
            return `${priority ? PRIORITY_GLYPH : ''}${GLYPHS[signifier]}`;
        },

        onViewClick(block, event) {
            if (!event.target.closest('a')) this.setFocus(block.key);
        },

        // Writes in flight are not awaited by the editor, so a failure is shown instead of thrown.
        save(record) {
            latest.set(record.id, record);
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
            const moved = active !== handle || this.focusedKey !== key;
            if (active && active !== handle) active.release();
            active = handle;
            const previous = this.focusedKey;
            if (moved) {
                history.seal();
                this.completion = null;
            }
            wantedCaret = caret;
            this.focusedKey = key;
            if (tidy && previous !== null && previous !== key) this.leave(previous);
        },

        // Every edit to a block record goes through here: it is saved and put on the undo stack as one step.
        // changes is a list of [before, after] versions; group lets a run of typing in one block merge into a single step.
        commit(changes, group = null) {
            if (changes.length === 0) return;
            this.$dispatch('toast-dismiss');
            changes.forEach(([, after]) => this.save(after));
            history.push(changes.map(([before, after]) => change(before, after)), { group });
        },

        undo() {
            this.travel(history.undo(id => latest.get(id), () => clock.tick()));
        },

        redo() {
            this.travel(history.redo(id => latest.get(id), () => clock.tick()));
        },

        travel(records) {
            this.$dispatch('toast-dismiss');
            records?.forEach(record => this.save(record));
            applyHistory(records);
        },

        // Shows the records of an undo or redo that belong to this page: rows are removed, updated or brought back.
        // Returns a block that changed, or where focus can go if the focused block disappeared.
        show(records) {
            const keyOf = id => [...rows].find(([, row]) => row.id === id)?.[0];
            const keysBefore = this.blocks.map(block => block.key);
            const focused = this.focusedKey;
            let target = null;
            for (const record of records) {
                const key = keyOf(record.id);
                if (record.deleted) {
                    if (key) this.discard(key);
                    continue;
                }
                if (key) {
                    Object.assign(rows.get(key), { record, parentId: record.data.parentId, order: record.data.order });
                    this.blocks.find(block => block.key === key).text = record.data.text;
                } else if (record.data.pageId === page.id) {
                    this.blocks.push(addRow(record.data, record));
                } else {
                    continue;
                }
                target ??= keyOf(record.id);
            }
            if (this.blocks.length === 0) this.blocks.push(addRow({ order: orderAfter([], -1), parentId: null }));
            this.refresh();
            const lost = focused !== null && !rows.has(focused);
            const fallback = lost ? focusAfterDelete(keysBefore.filter(key => rows.has(key) || key === focused), focused) ?? this.blocks[0].key : null;
            return { target, fallback };
        },

        focusOn(key) {
            this.setFocus(key);
            queueMicrotask(() => {
                const textarea = this.$root.querySelector(`[data-key="${key}"] textarea`);
                if (!textarea) return;
                autosize(textarea);
                // Moving a block in the DOM drops its focus.
                restoreCaret(textarea, textarea.value.length, textarea.value.length);
            });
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
                if (row.record) this.commit([[row.record, deleteRecord(row.record, clock.tick())]]);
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
            const before = row.record;
            if (!row.record) {
                if (text === '' && !force) return;
                row.record = newBlock({ id: row.id, pageId: page.id, parentId: row.parentId, order: row.order, text, createdAt: new Date().toISOString() }, clock.tick());
                block.time = gutterTime(row.record.data.createdAt);
            } else if (row.record.data.text !== text) {
                row.record = editRecord(row.record, { text }, clock.tick());
            } else {
                return;
            }
            this.commit([[before, row.record]], `text:${row.id}`);
        },

        // Saved on every input rather than debounced: IndexedDB writes started during unload are lost, so a
        // debounce would drop the last keystrokes of a reload straight after typing. Blur and pagehide flush as well.
        onInput(block, event) {
            block.text = event.target.value;
            autosize(event.target);
            this.flush(block.key);
            this.syncCompletion(event.target);
        },

        // Opens, updates or closes the popup from the text before the caret. Runs on input and whenever the caret may have moved.
        syncCompletion(textarea) {
            const caret = textarea.selectionStart;
            const trigger = textarea.selectionEnd === caret ? detectTrigger(textarea.value.slice(0, caret)) : null;
            if (!trigger) dismissed = null;
            const items = trigger && trigger.start !== dismissed ? suggest(trigger.mode, trigger.query) : [];
            if (items.length === 0) {
                this.completion = null;
                return;
            }
            const same = this.completion?.start === trigger.start && this.completion.query === trigger.query;
            this.completion = { ...trigger, items, index: same ? this.completion.index : 0, style: caretPlacement(textarea, caret, items.length) };
        },

        closeCompletion({ dismiss = false } = {}) {
            if (dismiss) dismissed = this.completion.start;
            this.completion = null;
        },

        onCompletionKey(block, key, textarea) {
            if (key === 'accept') return this.acceptCompletion(block, textarea);
            if (key === 'close') return this.closeCompletion({ dismiss: true });
            this.completion.index = moveSelection(this.completion.index, this.completion.items.length, key === 'next' ? 1 : -1);
            this.$nextTick(() => this.$root.querySelector('[data-completion] [aria-selected=true]')?.scrollIntoView({ block: 'nearest' }));
        },

        acceptCompletion(block, textarea, index = this.completion.index) {
            const { items, ...trigger } = this.completion;
            const result = accept(textarea.value, trigger, textarea.selectionStart, items[index]);
            this.completion = null;
            this.rewrite(block, textarea, result.text);
            textarea.setSelectionRange(result.caret, result.caret);
        },

        pickCompletion(block, index, event) {
            this.acceptCompletion(block, event.target.closest('[data-key]').querySelector('textarea'), index);
        },

        onKeydown(block, event) {
            const completing = this.completion ? completionKey(event) : null;
            if (completing) {
                event.preventDefault();
                this.onCompletionKey(block, completing, event.target);
                return;
            }
            const action = keyAction(event, event.target.value);
            if (action === 'newBlock') {
                event.preventDefault();
                this.insertBelow(block);
            } else if (action === 'newTask') {
                event.preventDefault();
                this.insertBelow(block, withSignifier('', '.'));
            } else if (action === 'toggleTask') {
                event.preventDefault();
                const text = toggleTask(event.target.value);
                this.rewrite(block, event.target, text, { stateAt: new Date().toISOString() });
                if (parse(text).signifier === 'x') this.offerSubtasks(block);
            } else if (action === 'clearSignifier') {
                event.preventDefault();
                this.rewrite(block, event.target, '');
            } else if (action === 'deleteBlock') {
                event.preventDefault();
                this.remove(block);
            } else if (action === 'undo' || action === 'redo') {
                event.preventDefault();
                this[action]();
            } else if (action === 'indent' || action === 'outdent' || action === 'moveUp' || action === 'moveDown') {
                event.preventDefault();
                const place = { indent, outdent, moveUp, moveDown }[action];
                this.move(block, place(outlineInput(), rows.get(block.key).id), event.target);
            }
        },

        insertBelow(block, text = '') {
            this.flush(block.key, { force: true });
            const created = addRow(placeAfter(outlineInput(), rows.get(block.key).id));
            created.text = text;
            this.blocks.push(created);
            this.refresh();
            this.flush(created.key);
            this.setFocus(created.key, 'end', { tidy: false });
        },

        // Replaces the text of the focused block as one undo step of its own, saved at once, with the caret where it was.
        rewrite(block, textarea, text, fields = {}) {
            const { selectionStart, selectionEnd } = textarea;
            this.flush(block.key, { force: true });
            const row = rows.get(block.key);
            const before = row.record;
            block.text = text;
            textarea.value = text;
            textarea.setSelectionRange(selectionStart, selectionEnd);
            autosize(textarea);
            row.record = editRecord(before, { text, ...fields }, clock.tick());
            this.commit([[before, row.record]]);
        },

        // A parent was just completed: when tasks below it are still open, a toast offers to complete them too.
        offerSubtasks(block) {
            const ids = openSubtasks(textedOutline(this.blocks), rows.get(block.key).id);
            if (ids.length === 0) return;
            this.$dispatch('toast', {
                message: `${ids.length} open sub-task${ids.length === 1 ? '' : 's'}`,
                actions: [
                    { label: 'Complete them too', run: () => this.completeAll(ids, block.key) },
                    { label: 'Undo', run: () => this.undo() },
                ],
            });
        },

        // Every task in `ids` becomes done as one undo step; focus goes back to the parent so Cmd-Z works at once.
        completeAll(ids, parentKey) {
            const stateAt = new Date().toISOString();
            const changes = [];
            for (const [key, row] of rows) {
                if (!ids.includes(row.id) || !row.record) continue;
                const before = row.record;
                const text = toggleTask(before.data.text);
                if (text === null) continue;
                row.record = editRecord(before, { text, stateAt }, clock.tick());
                this.blocks.find(block => block.key === key).text = text;
                changes.push([before, row.record]);
            }
            this.commit(changes);
            this.focusOn(parentKey);
        },

        move(block, to, textarea) {
            if (!to) return;
            const { selectionStart, selectionEnd } = textarea;
            this.relocate(block.key, to);
            queueMicrotask(() => restoreCaret(this.$root.querySelector(`[data-key="${block.key}"] textarea`), selectionStart, selectionEnd));
        },

        dropPlan(fromKey, toKey, position) {
            return dropAt(outlineInput(), rows.get(fromKey).id, rows.get(toKey).id, position);
        },

        drop(fromKey, toKey, position) {
            const to = this.dropPlan(fromKey, toKey, position);
            if (!to) return;
            this.relocate(fromKey, to);
            this.focusOn(fromKey);
        },

        relocate(key, to) {
            const row = rows.get(key);
            row.parentId = to.parentId;
            row.order = to.order;
            if (row.record) {
                const before = row.record;
                row.record = editRecord(before, to, clock.tick());
                this.commit([[before, row.record]]);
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
            const removed = [];
            for (const doomedKey of doomed) {
                const doomedRow = rows.get(doomedKey);
                if (doomedRow.record) removed.push([doomedRow.record, deleteRecord(doomedRow.record, clock.tick())]);
                this.discard(doomedKey);
            }
            this.commit(removed);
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
