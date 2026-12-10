import { allRecords, blocksOfPage } from './store.js';
import { pageId, journalTitle } from './records.js';
import { titleHref } from './route.js';
import { openFromEarlier, untypedRecent, migratePlan, signifierPlan, keepPlan, endOrder, previousMonth } from './migrate.js';
import { blockEditor } from './block-editor.js';
import { parse } from './signifiers.js';
import { effectiveDate } from './dates.js';
import { foldable } from './folds.js';
import * as session from './session.js';

// "Open from earlier" (SPEC §8.6) for the page `title`. On today's journal page: open tasks on earlier journal pages, plus
// untyped blocks of the last 7 days. On the current month page: last month's open goals. Any other page has none.
// Each action is one undo step; a migrated copy goes to the end of `title`, which shows it through session.sync.
export function earlierPanel(title) {
    const editor = blockEditor();
    let loads = 0;
    let edits = 0;
    let busy = false;
    // Records live outside the reactive state: IndexedDB cannot clone Alpine proxies.
    let blocks = new Map();
    let pages = [];

    const today = journalTitle(new Date());
    const mode = title === today ? 'day' : title === today.slice(0, 7) ? 'month' : null;
    const accept = mode === 'day'
        ? page => page.data.kind === 'journal' && page.data.title < today
        : page => page.id === pageId(previousMonth(title));

    const asItem = ({ block, page }) => ({
        key: block.id,
        text: block.data.text,
        dateOverride: block.data.dateOverride,
        createdAt: block.data.createdAt,
        title: page.data.title,
        href: titleHref(page.data.title),
    });

    return {
        ...editor,
        ...foldable('panel:earlier'),
        tasks: [],
        notes: [],

        init() {
            if (!mode) return;
            this.attach();
            this.load();
        },

        destroy() {
            if (mode) session.unregister(this.focusHandle());
        },

        async load() {
            if (!mode) return;
            const mine = ++loads;
            const seen = edits;
            const [blockRecords, pageRecords] = await Promise.all([allRecords('block'), allRecords('page')]);
            await this.adopt([...blockRecords, ...pageRecords]);
            // A read that started before an edit of this panel may not have it.
            if (mine !== loads || seen !== edits) return;
            blocks = new Map(blockRecords.map(record => [record.id, record]));
            pages = pageRecords;
            this.refresh();
        },

        entries() {
            return [...this.tasks, ...this.notes];
        },

        recordOf(key) {
            return blocks.get(key);
        },

        outlineOf(key) {
            const { pageId: id } = blocks.get(key).data;
            return [...blocks.values()].filter(record => !record.deleted && record.data.pageId === id);
        },

        stored(records) {
            edits++;
            records.forEach(record => blocks.set(record.id, record));
            this.syncOthers(records);
            this.refresh();
        },

        // A task being scheduled stays while its date editor is open.
        refresh() {
            const all = [...blocks.values()];
            this.tasks = openFromEarlier(all, pages, accept, this.dateEditKey).map(asItem);
            this.notes = mode === 'day' ? untypedRecent(all, pages, today).map(asItem) : [];
        },

        leave() {},
        removed() {},

        show(records) {
            edits++;
            records.filter(record => record.type === 'block').forEach(record => blocks.set(record.id, record));
            this.refresh();
            return { target: null, fallback: null };
        },

        onViewClick(item, event) {
            if (event.target.closest('.date-chip')) this.editDate(item.key);
        },

        // The click on Schedule that opened the editor is still on its way up the page.
        closeDateEditor(event) {
            const key = this.dateEditKey;
            if (event?.target.closest('[data-schedule]')?.closest('[data-key]')?.dataset.key === key) return;
            editor.closeDateEditor.call(this, event);
            if (this.dateEditKey === null) this.settle(key);
        },

        removeDate(item) {
            editor.removeDate.call(this, item);
            this.settle(item.key);
        },

        // `<` needs a date (SPEC §8.2): a block left without one goes back to an open task.
        settle(key) {
            const record = this.recordOf(key);
            if (record && parse(record.data.text).signifier === '<' && !effectiveDate(record)) this.commit(signifierPlan(record, '.', this.plan()));
            else this.refresh();
        },

        plan() {
            return { tick: () => this.tick(), now: new Date() };
        },

        async migrate(keys) {
            if (busy) return;
            busy = true;
            try {
                await this.migrateNow(keys);
            } finally {
                busy = false;
            }
        },

        async migrateNow(keys) {
            const target = pageId(title);
            const clock = await session.getClock();
            await session.ensurePage(title, clock, record => this.persist(record));
            const onTarget = await blocksOfPage(target);
            const changes = [];
            for (const key of keys) {
                const planned = migratePlan(this.outlineOf(key), key, { pageId: target, order: endOrder(onTarget) }, this.plan());
                planned.forEach(([before, after]) => { if (!before) onTarget.push(after); });
                changes.push(...planned);
            }
            this.commit(changes);
        },

        migrateAll() {
            return this.migrate(this.tasks.filter(item => parse(item.text).signifier === '.').map(item => item.key));
        },

        rewrite(item, signifier) {
            this.commit(signifierPlan(this.recordOf(item.key), signifier, this.plan()));
        },

        schedule(item) {
            this.editDate(item.key, 'day');
            this.rewrite(item, '<');
        },

        keep(item) {
            this.commit(keepPlan(this.recordOf(item.key), this.plan()));
        },
    };
}
