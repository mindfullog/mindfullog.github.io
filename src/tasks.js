import { allRecords } from './store.js';
import { openTasks } from './views.js';
import { parse, toggleTask, GLYPHS, PRIORITY_GLYPH } from './signifiers.js';
import { renderMarkdown } from './markdown.js';
import { parseRoute, journalHref } from './route.js';
import { compare } from './hlc.js';
import { editRecord, deleteRecord } from './records.js';
import { keyAction, focusAfterDelete, autosize, focusEditor, restoreCaret } from './editor.js';
import { descendantIds } from './outline.js';
import * as session from './session.js';

// The open tasks of every page, edited with the same block editor as the Journal. An edit is a new version of the
// block on its own page, on the same undo stack, and is shown on any Journal page that has the block on screen.
export function tasksScreen() {
    let loads = 0;
    let clock;
    let handle;
    let persist;
    let wantedCaret = 'end';
    // Records live outside the reactive state: IndexedDB cannot clone Alpine proxies.
    let blocks = new Map();
    let pages = [];

    return {
        items: [],
        loaded: false,
        focusedId: null,
        saveError: false,

        init() {
            persist = session.writer(failing => { this.saveError = failing; });
            handle = {
                release: () => this.release(),
                show: records => this.show(records),
                focusOn: id => this.focusOn(id),
            };
            session.register(handle);
            window.addEventListener('hashchange', () => this.onRoute());
            this.onRoute();
        },

        onRoute() {
            if (parseRoute(location.hash).screen === 'tasks') this.load();
        },

        // Read from IndexedDB each time the screen opens: writes made on the Journal are queued ahead of this read.
        async load() {
            const mine = ++loads;
            const [blockRecords, pageRecords, ready] = await Promise.all([allRecords('block'), allRecords('page'), session.getClock()]);
            if (mine !== loads) return;
            clock = ready;
            const known = [...blockRecords, ...pageRecords].map(record => record.hlc);
            if (known.length > 0) clock.receive(known.reduce((a, b) => (compare(a, b) >= 0 ? a : b)));
            blocks = new Map(blockRecords.map(record => [record.id, record]));
            pages = pageRecords;
            this.rebuild();
            this.loaded = true;
        },

        // The list is derived from the records, so a task completed or deleted anywhere drops out of it. The task being
        // edited stays until focus leaves it.
        rebuild() {
            const shown = new Map(this.items.map(item => [item.id, item]));
            this.items = openTasks([...blocks.values()], pages, this.focusedId).map(({ block, page }) => {
                const item = shown.get(block.id) ?? { id: block.id };
                return Object.assign(item, {
                    text: block.data.text,
                    title: page.data.title,
                    href: page.data.kind === 'journal' ? journalHref(page.data.title) : null,
                });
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

        // Focus is taken on mouse down, before the browser moves it: a task completed a moment ago leaves the list when
        // focus moves on, which would shift the one under the pointer before the click could land.
        onViewDown(item, event) {
            if (event.target.closest('a')) return;
            event.preventDefault();
            this.setFocus(item.id);
        },

        setFocus(id, caret = 'end') {
            const previous = this.focusedId;
            session.takeFocus(handle, previous === id);
            wantedCaret = caret;
            this.focusedId = id;
            if (previous !== null && previous !== id) this.leave(previous);
        },

        // Another screen took focus.
        release() {
            const id = this.focusedId;
            this.focusedId = null;
            if (id !== null) this.leave(id);
        },

        leave(id) {
            this.flush(id);
            this.rebuild();
        },

        focusOn(id) {
            this.setFocus(id);
            queueMicrotask(() => {
                const textarea = this.$root.querySelector(`[data-key="${id}"] textarea`);
                if (!textarea) return;
                autosize(textarea);
                restoreCaret(textarea, textarea.value.length, textarea.value.length);
            });
        },

        editorReady(textarea) {
            focusEditor(textarea, wantedCaret);
        },

        // Another window taking focus blurs the textarea too; the task stays open for editing then.
        onBlur(item) {
            if (this.focusedId === item.id && document.hasFocus()) this.release();
            else this.flush(item.id);
        },

        // Every edit is a new version of the block record, put on the undo stack and shown on the other screens.
        commit(changes, group = null) {
            this.$dispatch('toast-dismiss');
            session.commit(record => persist(record), changes, group);
            const written = changes.map(([, after]) => after);
            written.forEach(record => blocks.set(record.id, record));
            session.sync(written, handle);
        },

        flush(id) {
            const record = blocks.get(id);
            const item = this.items.find(other => other.id === id);
            if (!record || record.deleted || !item || record.data.text === item.text) return;
            this.commit([[record, editRecord(record, { text: item.text }, clock.tick())]], `text:${id}`);
        },

        // Saved on every input, as on the Journal.
        onInput(item, event) {
            item.text = event.target.value;
            autosize(event.target);
            this.flush(item.id);
        },

        // Only the keys that edit a single block do anything: the outline keys have no meaning in a flat list.
        onKeydown(item, event) {
            const action = keyAction(event, event.target.value);
            if (action === null) return;
            event.preventDefault();
            if (action === 'toggleTask') this.rewrite(item, event.target, toggleTask(event.target.value));
            else if (action === 'deleteBlock') this.remove(item);
            else if (action === 'undo' || action === 'redo') this.travel(action);
        },

        travel(direction) {
            this.$dispatch('toast-dismiss');
            session.travel(direction, clock, record => persist(record));
        },

        rewrite(item, textarea, text) {
            const { selectionStart, selectionEnd } = textarea;
            this.flush(item.id);
            const before = blocks.get(item.id);
            item.text = text;
            textarea.value = text;
            textarea.setSelectionRange(selectionStart, selectionEnd);
            autosize(textarea);
            this.commit([[before, editRecord(before, { text, stateAt: new Date().toISOString() }, clock.tick())]]);
        },

        // The block and everything under it on its page go in one undo step.
        remove(item) {
            const { pageId } = blocks.get(item.id).data;
            const onPage = [...blocks.values()].filter(record => !record.deleted && record.data.pageId === pageId);
            const doomed = new Set([item.id, ...descendantIds(onPage, item.id)]);
            const next = focusAfterDelete(this.items.map(other => other.id).filter(id => id === item.id || !doomed.has(id)), item.id);
            this.commit([...doomed].map(id => [blocks.get(id), deleteRecord(blocks.get(id), clock.tick())]));
            this.focusedId = null;
            this.rebuild();
            if (next !== null) this.setFocus(next);
        },

        // Shows the records of an undo, redo or edit elsewhere. Returns a task that changed, or where focus can go if
        // the focused one disappeared.
        show(records) {
            if (!this.loaded) return { target: null, fallback: null };
            const before = this.items.map(item => item.id);
            records.forEach(record => blocks.set(record.id, record));
            this.rebuild();
            const shown = new Set(this.items.map(item => item.id));
            const target = records.find(record => !record.deleted && shown.has(record.id))?.id ?? null;
            const lost = this.focusedId !== null && !shown.has(this.focusedId);
            const fallback = lost ? focusAfterDelete(before.filter(id => shown.has(id) || id === this.focusedId), this.focusedId) : null;
            return { target, fallback };
        },
    };
}
