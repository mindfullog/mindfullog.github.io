import { allRecords } from './store.js';
import { openTasks, taskChildren, groupTasks } from './views.js';
import { buildTree } from './outline.js';
import { foldState, saveFold, FOLDS_CHANGED } from './folds.js';
import { parseRoute, journalHref, tasksHref, blockHref } from './route.js';
import { onRoute } from './shell.js';
import { focusAfterDelete } from './editor.js';
import { blockEditor } from './block-editor.js';
import { filterTasks, taskMarkers } from './markers.js';

const GROUP_LABELS = { overdue: 'Overdue', today: 'Today', upcoming: 'Upcoming', undated: 'Undated' };

// The open tasks of every page, edited with the same block editor as the Journal. An edit is a new version of the
// block on its own page, on the same undo stack, and is shown on any Journal page that has the block on screen.
export function tasksScreen() {
    let loads = 0;
    // Records live outside the reactive state: IndexedDB cannot clone Alpine proxies.
    let blocks = new Map();
    let pages = [];

    return {
        ...blockEditor(),
        items: [],
        groups: [],
        loaded: false,
        // The marker the list is filtered by, from the route, and the markers of all open tasks to choose from.
        marker: null,
        markers: [],
        // The tasks whose subtree is open: per view, for the session.
        expanded: {},

        toggleChildren(item) {
            this.expanded[item.key] = !this.expanded[item.key];
        },

        // The source page's fold state, shared with the Journal and Page screens.
        toggleChildFold(child) {
            saveFold(child.key, !child.folded);
        },

        // A click that ends a text selection does not leave the screen, nor does one on a link inside the child.
        openChild(child, event) {
            if (event.target.closest('a') || !window.getSelection().isCollapsed) return;
            location.hash = child.href;
        },

        init() {
            this.attach();
            const open = ({ screen, marker }) => {
                if (screen !== 'tasks') return;
                this.marker = marker ?? null;
                this.load();
            };
            onRoute(open);
            window.addEventListener(FOLDS_CHANGED, () => this.loaded && this.refresh());
            open(parseRoute(location.hash));
        },

        // Read from IndexedDB each time the screen opens: writes made on the Journal are queued ahead of this read.
        async load() {
            const mine = ++loads;
            const [blockRecords, pageRecords] = await Promise.all([allRecords('block'), allRecords('page')]);
            await this.adopt([...blockRecords, ...pageRecords]);
            if (mine !== loads) return;
            blocks = new Map(blockRecords.map(record => [record.id, record]));
            pages = pageRecords;
            this.refresh();
            this.loaded = true;
        },

        entries() {
            return this.items;
        },

        tasksHref,


        isFilter(marker) {
            return this.marker?.toLowerCase() === marker.toLowerCase();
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

        // The list is derived from the records, so a task completed or deleted anywhere drops out of it. The task being
        // edited stays until focus leaves it.
        refresh() {
            const shown = new Map(this.items.map(item => [item.key, item]));
            const open = openTasks([...blocks.values()], pages, this.focusedKey);
            this.markers = taskMarkers(open);
            if (this.marker && !this.markers.some(known => this.isFilter(known))) this.markers.push(this.marker);
            const folds = foldState();
            const byPage = new Map();
            for (const block of blocks.values()) {
                if (block.deleted) continue;
                if (!byPage.has(block.data.pageId)) byPage.set(block.data.pageId, []);
                byPage.get(block.data.pageId).push(block);
            }
            const trees = new Map([...byPage].map(([id, own]) => [id, buildTree(own)]));
            const grouped = groupTasks(filterTasks(open, this.marker, this.focusedKey), new Date())
                .filter(({ tasks }) => tasks.length > 0)
                .map(({ name, tasks }) => ({
                    name,
                    label: GROUP_LABELS[name],
                    items: tasks.map(({ block, page }) => {
                        const item = shown.get(block.id) ?? { key: block.id };
                        const { count, shown: below } = taskChildren(trees.get(block.data.pageId), block.id, folds);
                        return Object.assign(item, {
                            childCount: count,
                            children: below.map(({ block: child, depth, hasChildren }) => ({ key: child.id, href: blockHref(page.data.title, child.id), text: child.data.text, createdAt: child.data.createdAt, dateOverride: child.data.dateOverride, depth, hasChildren, folded: Boolean(folds[child.id]) })),
                            text: block.data.text,
                            dateOverride: block.data.dateOverride,
                            createdAt: block.data.createdAt,
                            title: page.data.title,
                            href: page.data.kind === 'journal' ? journalHref(page.data.title) : null,
                        });
                    }),
                }));
            this.groups = grouped;
            this.items = grouped.flatMap(({ items }) => items);
        },

        // Focus is taken on mouse down, before the browser moves it: a task completed a moment ago leaves the list when
        // focus moves on, which would shift the one under the pointer before the click could land.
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

        // Another window taking focus blurs the textarea too; the task stays open for editing then.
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

        // Shows the records of an undo, redo or edit elsewhere. Returns a task that changed, or where focus can go if
        // the focused one disappeared.
        show(records) {
            if (!this.loaded) return { target: null, fallback: null };
            const before = this.items.map(item => item.key);
            for (const record of records) {
                if (record.type === 'block') {
                    blocks.set(record.id, record);
                } else if (record.type === 'page') {
                    const index = pages.findIndex(page => page.id === record.id);
                    if (index >= 0) pages[index] = record;
                    else pages.push(record);
                }
            }
            this.refresh();
            const shown = new Set(this.items.map(item => item.key));
            const target = records.find(record => !record.deleted && shown.has(record.id))?.id ?? null;
            const lost = this.focusedKey !== null && !shown.has(this.focusedKey);
            const fallback = lost ? focusAfterDelete(before.filter(key => shown.has(key) || key === this.focusedKey), this.focusedKey) : null;
            return { target, fallback };
        },
    };
}
