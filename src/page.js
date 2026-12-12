import { allRecords, getRecord, putRecords } from './store.js';
import { foldState, saveFold, FOLDS_CHANGED } from './folds.js';
import { pageId, pageKind, normaliseTitle } from './records.js';
import { glyphOf } from './signifiers.js';
import { linkedReferences, namespaceChildren } from './views.js';
import { renderBlock } from './markdown.js';
import { parseRoute, pageHref, titleHref, futureHref, blockHref } from './route.js';
import { onRoute } from './shell.js';
import { planRename } from './rename.js';
import { favouriteId, isStarred, planFavouriteToggle } from './favourites.js';
import * as session from './session.js';

// Any named page: its blocks, edited with the Journal's outliner, then the blocks on other pages that link to it.
// The outliner is a `journalApp` component made fresh each time the screen opens, so it always reads the page anew.
export function pageScreen() {
    let opens = 0;
    let loads = 0;
    let refreshes = 0;
    let writer;

    return {
        // { title, weekday, n } for journalApp; null until the first page has loaded.
        current: null,
        references: [],
        children: [],
        starred: false,
        renaming: false,
        renameDraft: '',
        renameError: '',

        init() {
            onRoute(route => this.open(route));
            this.open(parseRoute(location.hash));
            window.addEventListener(FOLDS_CHANGED, () => this.current && this.refresh());
            session.register({ release() {}, focusOn() {}, show: records => this.follow(records) });
        },

        // Undo or redo of a rename deletes the page on screen and revives another: the route follows to it.
        follow(records) {
            const shownStar = this.current && favouriteId(pageId(this.current.title));
            const remote = records.find(record => record.id === shownStar);
            if (remote) this.starred = isStarred(remote);
            if (this.current) this.refresh(records);
            if (parseRoute(location.hash).screen === 'page' && this.current) {
                const shown = pageId(this.current.title);
                const revived = records.find(record => record.type === 'page' && !record.deleted);
                if (revived && records.some(record => record.id === shown && record.deleted)) location.hash = pageHref(revived.data.title);
            }
            return { target: null, fallback: null };
        },

        // Derives the references again from what is stored with `records` laid over it, as a save may not have landed yet.
        async refresh(records = []) {
            const mine = loads;
            const latestRefresh = ++refreshes;
            const id = pageId(this.current.title);
            const [blocks, pages] = await Promise.all([allRecords('block'), allRecords('page')]);
            if (mine !== loads || latestRefresh !== refreshes) return;
            const latest = new Map([...blocks, ...pages].map(record => [record.id, record]));
            records.forEach(record => latest.set(record.id, record));
            this.derive([...latest.values()].filter(record => record.type === 'block'), [...latest.values()].filter(record => record.type === 'page'), id);
        },

        derive(blocks, pages, id) {
            const folds = foldState();
            this.references = linkedReferences(blocks, pages, id, folds).map(({ page, blocks: linking, subtrees }) => ({
                key: page.id,
                title: page.data.title,
                href: titleHref(page.data.title),
                blocks: linking.map(block => ({
                    key: block.id,
                    text: block.data.text,
                    dateOverride: block.data.dateOverride,
                    createdAt: block.data.createdAt,
                    hasChildren: subtrees.get(block.id).count > 0,
                    folded: Boolean(folds[block.id]),
                    children: subtrees.get(block.id).shown.map(({ block: child, depth, hasChildren }) => ({
                        key: child.id,
                        href: blockHref(page.data.title, child.id),
                        text: child.data.text,
                        dateOverride: child.data.dateOverride,
                        createdAt: child.data.createdAt,
                        depth,
                        hasChildren,
                        folded: Boolean(folds[child.id]),
                    })),
                })),
            }));
        },

        toggleReferenceFold(entry) {
            saveFold(entry.key, !entry.folded);
        },

        // Read from IndexedDB each time the screen opens: writes made on the Journal are queued ahead of this read.
        async open({ screen, title }) {
            if (screen !== 'page') return;
            const mine = ++loads;
            this.current = null;
            this.children = [];
            this.renaming = false;
            const id = pageId(title);
            const [record, blocks, pages, star] = await Promise.all([getRecord(id), allRecords('block'), allRecords('page'), getRecord(favouriteId(id))]);
            if (mine !== loads) return;
            this.starred = isStarred(star);
            this.derive(blocks, pages, id);
            this.children = namespaceChildren(pages, title).map(child => ({
                key: child.id,
                name: child.title.split('/').pop(),
                href: pageHref(child.title),
            }));
            const live = record && !record.deleted;
            const year = pageKind(title) === 'future' ? Number(normaliseTitle(title).slice('future/'.length)) : null;
            this.current = { title: live ? record.data.title : title, weekday: '', renamable: live && record.data.kind === 'named', year, n: ++opens };
        },

        async toggleFavourite() {
            if (!this.current) return;
            const title = this.current.title;
            const id = pageId(title);
            const [page, favourite] = await Promise.all([getRecord(id), getRecord(favouriteId(id))]);
            const clock = await session.getClock([page, favourite].filter(Boolean));
            const records = planFavouriteToggle({ title, page, favourite, at: new Date().toISOString() }, () => clock.tick());
            await putRecords(records);
            this.starred = !records.at(-1).deleted;
        },

        startRename() {
            this.renameDraft = this.current.title;
            this.renameError = '';
            this.renaming = true;
        },

        // One undo step; the route then follows the page to its new title, which opens it afresh.
        async submitRename() {
            const [pages, blocks, favourites] = await Promise.all([allRecords('page'), allRecords('block'), allRecords('favourite')]);
            const clock = await session.getClock([...pages, ...blocks, ...favourites]);
            const plan = planRename({ pages, blocks, favourites, from: this.current.title, to: this.renameDraft, tick: () => clock.tick() });
            if (plan.error) {
                this.renameError = plan.error;
                return;
            }
            writer ??= session.writer(failing => { this.renameError = failing ? 'Not saved' : ''; });
            session.commit(writer, plan.changes);
            session.sync(plan.changes.map(([, after]) => after), null);
            location.hash = pageHref(plan.changes[0][1].data.title);
        },

        render(entry) {
            return renderBlock(entry.text, entry.createdAt, entry.dateOverride);
        },
        glyph: glyphOf,
        futureHref,
    };
}
