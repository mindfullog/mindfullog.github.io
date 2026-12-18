import { newPage, newBlock, editRecord, deleteRecord, pageId, pageKind, ulid, orderBetween } from './records.js';
import { getRecord, blocksOfPage, journalTitlesBefore, allRecords, getMeta, setMeta } from './store.js';
import { previousMonth, openFromEarlier } from './migrate.js';
import { pageHref, parseRoute } from './route.js';
import { withSignifier } from './signifiers.js';
import { parseProperties } from './properties.js';
import { parseEntry, parseHabit, habitDefinitions, habitChips, HABIT_TEMPLATE } from './habits.js';
import { renderBlock } from './markdown.js';
import { orderAfter, focusAfterDelete, gutterTime, restoreCaret } from './editor.js';
import { visibleOrder, indent, outdent, placeAfter, moveUp, moveDown, dropAt } from './outline.js';
import { attachDrag } from './drag.js';
import { blockEditor } from './block-editor.js';
import { timerBlocks } from './timer-blocks.js';
import { foldState, saveFold, FOLDS_CHANGED } from './folds.js';
import * as session from './session.js';

export function journalApp(day, { foldable = false } = {}) {
    // Records live outside the reactive state: IndexedDB cannot clone Alpine proxies. Rows are keyed by block id.
    const rows = new Map();
    let page;
    let saved = false;
    let onPageHide;
    let onVisibility;
    let onHabitCreated;
    let onHashChange;
    let onFoldsChanged;
    const creating = new Set();
    let loaded;
    const whenLoaded = new Promise(resolve => { loaded = resolve; });
    const folds = foldState();

    function addRow({ order, parentId }, record = null) {
        const id = record ? record.id : ulid();
        rows.set(id, { record, parentId, order });
        return { key: id, text: record ? record.data.text : '', dateOverride: record?.data.dateOverride, timer: record?.data.timer, createdAt: record?.data.createdAt, time: record ? gutterTime(record.data.createdAt) : '', depth: 0, hidden: false, hasChildren: false, folded: Boolean(folds[id]) };
    }

    return {
        ...blockEditor(),
        ...timerBlocks(),
        heading: { title: day.title, weekday: day.weekday },
        isToday: Boolean(day.today),
        blocks: [],
        dayFolded: foldable ? (foldState()[`day:${day.title}`] ?? !day.today) : false,

        expandDay() {
            if (!this.dayFolded) return;
            this.dayFolded = false;
            saveFold(`day:${this.heading.title}`, false);
        },

        toggleDay() {
            this.dayFolded = !this.dayFolded;
            saveFold(`day:${this.heading.title}`, this.dayFolded);
        },

        async init() {
            onPageHide = () => this.flushFocused();
            onVisibility = () => {
                if (document.hidden) this.flushFocused();
            };
            const id = pageId(this.heading.title);
            const found = await getRecord(id);
            const records = await blocksOfPage(id);
            records.forEach(session.remember);
            await this.adopt([found, ...records].filter(Boolean));
            saved = Boolean(found && !found.deleted);
            // Start day runs once per day; a link can create today's page record before the day is first opened.
            const startDay = this.isToday && await this.firstOpen();
            // A tombstone is written over, so the page comes back with its first block.
            const data = { title: this.heading.title, kind: pageKind(this.heading.title), createdAt: new Date().toISOString() };
            page = saved ? found : found ? { ...found, hlc: this.tick(), base: found.hlc, deleted: false, data } : newPage(data, this.tick());
            // A named page is created with its first block (or by a link to it), not by being looked at.
            if (!saved && page.data.kind === 'journal') this.savePage();
            window.addEventListener('pagehide', onPageHide);
            document.addEventListener('visibilitychange', onVisibility);
            onHabitCreated = ({ detail }) => { this.habits = new Map([...(this.habits ?? []), [detail.id, detail.definition]]); };
            onHashChange = () => {
                this.loadHabits();
                this.syncFolds();
            };
            onFoldsChanged = () => this.syncFolds();
            window.addEventListener('habit-created', onHabitCreated);
            window.addEventListener('hashchange', onHashChange);
            window.addEventListener(FOLDS_CHANGED, onFoldsChanged);
            attachDrag(this.$root, (from, to, position) => this.dropPlan(from, to, position) !== null, (from, to, position) => this.drop(from, to, position));
            this.blocks = records.map(record => addRow(record.data, record));
            this.refresh();
            if (this.blocks.length === 0) {
                const block = addRow({ order: orderAfter([], -1), parentId: null });
                this.blocks.push(block);
                if (this.isToday) this.setFocus(block.key);
            } else if (this.isToday) {
                const blank = this.blocks.findLast(block => block.text === '');
                if (blank) this.setFocus(blank.key);
                else this.insertAtEnd();
            }
            this.attach();
            loaded();
            this.startClock();
            this.loadHabits();
            this.$dispatch('page-ready');
            const target = parseRoute(location.hash).block;
            if (target && !foldable) this.focusBlock(target);
            if (startDay) this.offerMonthMigration();
        },

        // Opens the day and the block's folded ancestors, then scrolls to the block and puts the caret in it. An id not on this page does nothing.
        async focusBlock(id) {
            await whenLoaded;
            if (!this.blocks.some(block => block.key === id)) return;
            this.expandDay();
            this.reveal(id);
            await this.$nextTick();
            // The row shows once Alpine has rendered the unfolded ancestors and the screen is on display; a hidden textarea takes no focus.
            for (let waited = 0; waited < 1000 && this.$root.querySelector(`[data-key="${id}"]`)?.offsetParent == null; waited += 20) await new Promise(resolve => setTimeout(resolve, 20));
            this.focusOn(id);
            await this.$nextTick();
            this.$root.querySelector(`[data-key="${id}"]`)?.scrollIntoView({ block: 'center' });
        },

        async firstOpen() {
            try {
                if (await getMeta('startDay') === this.heading.title) return false;
                await setMeta('startDay', this.heading.title);
                return true;
            } catch {
                return false;
            }
        },

        insertAtEnd() {
            const last = this.blocks.filter(block => block.depth === 0).at(-1);
            const created = addRow({ parentId: null, order: orderBetween(last ? rows.get(last.key).order : null, null) });
            this.blocks.push(created);
            this.refresh();
            this.setFocus(created.key);
        },

        // Appends `text` as a new top-level block, reusing a blank one at the end, and focuses it as if it had been typed.
        async appendEntry(text) {
            await whenLoaded;
            // The Journal may still be on its way onto the screen, and a hidden textarea cannot take focus. Timers, not
            // animation frames: those stop in a background tab. The block is added either way; only its focus is lost.
            for (let waited = 0; waited < 1500 && !this.$root.checkVisibility(); waited += 50) await new Promise(resolve => setTimeout(resolve, 50));
            this.expandDay();
            const last = this.blocks.at(-1);
            if (!last || last.text !== '' || last.depth !== 0) this.insertAtEnd();
            this.prefill(this.blocks.at(-1).key, text);
        },

        // Start day (SPEC §8.10): when the last journal day is in an earlier month and last month's page has open goals.
        async offerMonthMigration() {
            const month = this.heading.title.slice(0, 7);
            const last = (await journalTitlesBefore(this.heading.title)).sort().at(-1);
            if (!last || last.slice(0, 7) >= month) return;
            const lastMonth = previousMonth(month);
            const [blocks, pages] = await Promise.all([allRecords('block'), allRecords('page')]);
            const goals = openFromEarlier(blocks.filter(block => !block.deleted), pages, page => page.id === pageId(lastMonth));
            if (goals.length === 0) return;
            this.$dispatch('toast', {
                message: `New month: ${goals.length} open goal${goals.length === 1 ? '' : 's'} in ${lastMonth}`,
                actions: [{ label: 'Migrate goals', run: () => { location.hash = pageHref(month); } }],
            });
        },

        destroy() {
            window.removeEventListener('pagehide', onPageHide);
            document.removeEventListener('visibilitychange', onVisibility);
            window.removeEventListener('habit-created', onHabitCreated);
            window.removeEventListener('hashchange', onHashChange);
            window.removeEventListener(FOLDS_CHANGED, onFoldsChanged);
            this.flushFocused();
            this.stopClock();
            session.unregister(this.focusHandle());
        },

        // Habit pages tell which `=` entries have a habit. They are read again after a route change, which may have created one.
        async loadHabits() {
            if (this.habits !== null && !this.isToday && !this.blocks.some(block => parseEntry(block.text))) return;
            const [blocks, pages] = await Promise.all([allRecords('block'), allRecords('page')]);
            this.habits = habitDefinitions(blocks, pages);
        },

        // Today's header (SPEC §8.10): boolean habits with no entry on this page.
        chips() {
            return habitChips(this.habits, this.blocks.map(block => block.text));
        },

        // A tap fills the empty block at the end, or adds a block after the last top-level one.
        addEntry(name) {
            let entry = this.blocks.at(-1);
            if (entry.text !== '') {
                const last = rows.get(this.blocks.filter(block => block.depth === 0).at(-1).key);
                entry = addRow({ parentId: null, order: orderBetween(last.order, null) });
                this.blocks.push(entry);
                this.refresh();
            }
            entry.text = `= ${name}`;
            this.flush(entry.key, { force: true });
        },

        async createHabit(name) {
            const title = `habits/${name}`;
            const id = pageId(title);
            if (creating.has(id)) return;
            creating.add(id);
            try {
                await session.ensurePage(title, await session.getClock(), record => this.persist(record));
                if ((await blocksOfPage(id)).length === 0) {
                    this.persist(newBlock({ pageId: id, parentId: null, order: orderAfter([], -1), text: HABIT_TEMPLATE, createdAt: new Date().toISOString() }, this.tick()));
                }
            } finally {
                creating.delete(id);
            }
            window.dispatchEvent(new CustomEvent('habit-created', { detail: { id, definition: { name, ...parseHabit(HABIT_TEMPLATE) } } }));
        },

        savePage() {
            this.persist(page);
            saved = true;
        },

        entries() {
            return this.blocks;
        },

        recordOf(key) {
            return rows.get(key)?.record;
        },

        // The outline with the text on screen, which for the focused block is ahead of its record.
        outlineOf() {
            const textOf = new Map(this.blocks.map(block => [block.key, block.text]));
            return [...rows].map(([id, row]) => ({ id, hlc: row.record ? row.record.hlc : '', deleted: false, data: { parentId: row.parentId, order: row.order, text: textOf.get(id) ?? '' } }));
        },

        stored(records) {
            records.forEach(record => {
                const row = rows.get(record.id);
                if (row) row.record = record;
            });
        },

        refresh() {
            const byKey = new Map(this.blocks.map(block => [block.key, block]));
            this.blocks = visibleOrder(this.outlineOf()).map(({ id, depth }) => {
                const block = byKey.get(id);
                block.depth = depth;
                return block;
            });
            let cut = null;
            this.blocks.forEach((block, index) => {
                const next = this.blocks[index + 1];
                block.hasChildren = Boolean(next && next.depth > block.depth);
                block.hidden = cut !== null && block.depth > cut;
                if (!block.hidden) {
                    cut = block.hasChildren && block.folded ? block.depth : null;
                }
            });
        },

        // Another screen's fold arrows write the same state while this day stays loaded.
        syncFolds() {
            const latest = foldState();
            if (this.blocks.every(block => Boolean(latest[block.key]) === block.folded)) return;
            Object.keys(folds).forEach(key => delete folds[key]);
            Object.assign(folds, latest);
            this.blocks.forEach(block => { block.folded = Boolean(folds[block.key]); });
            this.refresh();
        },

        toggleBlock(block) {
            block.folded = !block.folded;
            folds[block.key] = block.folded;
            saveFold(block.key, block.folded);
            this.refresh();
        },

        // A block about to be edited must be on screen: its folded ancestors open.
        reveal(key) {
            let id = rows.get(key)?.parentId;
            let changed = false;
            while (id) {
                const parent = this.blocks.find(block => block.key === id);
                if (parent?.folded) {
                    parent.folded = false;
                    folds[id] = false;
                    saveFold(id, false);
                    changed = true;
                }
                id = rows.get(id)?.parentId;
            }
            if (changed) this.refresh();
        },

        // Only the first top-level block of a page holds properties (SPEC §8.11).
        properties(block) {
            return this.blocks.find(first => first.depth === 0)?.key === block.key ? parseProperties(block.text).properties : [];
        },

        hasBody(block) {
            return this.properties(block).length === 0 || parseProperties(block.text).rest !== '';
        },

        renderBody(block) {
            return this.properties(block).length ? renderBlock(parseProperties(block.text).rest, block.createdAt, block.dateOverride, this.habits) : this.render(block);
        },

        onViewClick(block, event) {
            if (event.target.closest('.date-chip')) this.editDate(block.key);
            else if (event.target.closest('.create-habit')) this.createHabit(event.target.closest('.create-habit').dataset.habit);
            else if (!event.target.closest('a')) this.setFocus(block.key);
        },

        // Shows the records of an undo or redo that belong to this page: rows are removed, updated or brought back.
        // Returns a block that changed, or where focus can go if the focused block disappeared.
        // keepFocused: the focused block keeps the text being typed, for records that arrive from elsewhere.
        show(records, { keepFocused = false } = {}) {
            const keysBefore = this.blocks.map(block => block.key);
            const focused = this.focusedKey;
            let target = null;
            for (const record of records) {
                if (record.deleted) {
                    this.discard(record.id);
                    continue;
                }
                if (rows.has(record.id) && record.data.pageId !== page.id) {
                    this.discard(record.id);
                    continue;
                }
                if (rows.has(record.id)) {
                    Object.assign(rows.get(record.id), { record, parentId: record.data.parentId, order: record.data.order });
                    const patch = { dateOverride: record.data.dateOverride, timer: record.data.timer };
                    if (!keepFocused || record.id !== focused) patch.text = record.data.text;
                    Object.assign(this.entry(record.id), patch);
                } else if (record.data.pageId === page.id) {
                    this.blocks.push(addRow(record.data, record));
                } else {
                    continue;
                }
                target ??= record.id;
            }
            if (this.blocks.length === 0) this.blocks.push(addRow({ order: orderAfter([], -1), parentId: null }));
            this.refresh();
            const lost = focused !== null && !rows.has(focused);
            const fallback = lost ? focusAfterDelete(keysBefore.filter(key => rows.has(key) || key === focused), focused) ?? this.blocks[0].key : null;
            return { target, fallback };
        },

        // An empty block is dropped when focus moves on, unless it is the only one. A saved one is deleted too.
        leave(key) {
            const row = rows.get(key);
            if (!row) return;
            const index = this.blocks.findIndex(block => block.key === key);
            const hasChildren = this.blocks[index + 1]?.depth > this.blocks[index].depth;
            if (this.blocks.length > 1 && !hasChildren && this.blocks[index].text === '') {
                if (row.record) this.commit([[row.record, deleteRecord(row.record, this.tick())]]);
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

        draft(key, force) {
            const block = this.entry(key);
            if (block.text === '' && !force) return null;
            if (!saved) this.savePage();
            const row = rows.get(key);
            const record = newBlock({ id: key, pageId: page.id, parentId: row.parentId, order: row.order, text: block.text, createdAt: new Date().toISOString() }, this.tick());
            block.createdAt = record.data.createdAt;
            block.time = gutterTime(record.data.createdAt);
            return record;
        },

        removed(next, notFirst) {
            if (next === null) {
                const created = addRow({ order: orderAfter([], -1), parentId: null });
                this.blocks.push(created);
                this.setFocus(created.key);
            } else {
                this.setFocus(next, notFirst ? 'end' : 'start');
            }
        },

        onStructureKey(block, action, event) {
            if (action === 'newBlock') {
                this.insertBelow(block);
            } else if (action === 'newTask') {
                this.insertBelow(block, withSignifier('', '.'));
            } else if (action === 'clearSignifier') {
                this.rewrite(block, event.target, '');
            } else if (action === 'indent' || action === 'outdent' || action === 'moveUp' || action === 'moveDown') {
                const place = { indent, outdent, moveUp, moveDown }[action];
                this.move(block, place(this.outlineOf(), block.key), event.target);
            }
        },

        // New blocks beside `key`, in the order given, just above or just below it: [undefined, record] pairs for one commit.
        siblingRecords(key, texts, where) {
            const row = rows.get(key);
            const orders = [...rows.values()].filter(other => other.parentId === row.parentId).map(other => other.order).sort();
            let [low, high] = where === 'above'
                ? [orders.findLast(order => order < row.order) ?? null, row.order]
                : [row.order, orders.find(order => order > row.order) ?? null];
            const createdAt = new Date().toISOString();
            return texts.map(text => {
                low = orderBetween(low, high);
                const record = newBlock({ pageId: page.id, parentId: row.parentId, order: low, text, createdAt }, this.tick());
                this.blocks.push(addRow(record.data, record));
                return [undefined, record];
            });
        },

        insertBelow(block, text = '') {
            this.flush(block.key, { force: true });
            const created = addRow(placeAfter(this.outlineOf(), block.key));
            created.text = text;
            this.blocks.push(created);
            this.refresh();
            this.flush(created.key);
            this.setFocus(created.key, 'end', { tidy: false });
        },

        move(block, to, textarea) {
            if (!to) return;
            const { selectionStart, selectionEnd } = textarea;
            this.relocate(block.key, to);
            queueMicrotask(() => restoreCaret(this.$root.querySelector(`[data-key="${block.key}"] textarea`), selectionStart, selectionEnd));
        },

        dropPlan(fromKey, toKey, position) {
            return dropAt(this.outlineOf(), fromKey, toKey, position);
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
            if (row.record) this.commit([[row.record, editRecord(row.record, to, this.tick())]]);
            this.refresh();
        },
    };
}
