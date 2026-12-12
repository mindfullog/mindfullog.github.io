import { compare } from './hlc.js';
import { titleHref } from './route.js';
import { onRoute } from './shell.js';

const BATCH = 30;

// Pages are ranked by the latest surviving page or block write. This makes a page rise
// after either being created, renamed, or edited.
export function recentPages(records) {
    const pages = new Map();
    const changed = new Map();
    for (const record of records) {
        if (record.type === 'page' && !record.deleted) {
            pages.set(record.id, record);
            changed.set(record.id, record.hlc);
        }
    }
    for (const record of records) {
        if (record.type !== 'block' || record.deleted || !pages.has(record.data.pageId)) continue;
        const previous = changed.get(record.data.pageId);
        if (compare(record.hlc, previous) > 0) changed.set(record.data.pageId, record.hlc);
    }
    const starred = new Set();
    for (const record of records) {
        if (record.type === 'favourite' && !record.deleted) starred.add(record.data.pageId);
    }
    const text = new Map([...pages].map(([id, page]) => [id, page.data.title.toLocaleLowerCase()]));
    for (const record of records) {
        if (record.type !== 'block' || record.deleted || !text.has(record.data.pageId)) continue;
        text.set(record.data.pageId, `${text.get(record.data.pageId)}\n${record.data.text.toLocaleLowerCase()}`);
    }
    return [...pages.values()]
        .map(page => ({
            key: page.id,
            title: page.data.title,
            href: titleHref(page.data.title),
            changed: changed.get(page.id),
            favourite: starred.has(page.id),
            searchText: text.get(page.id),
        }))
        .sort((a, b) => compare(b.changed, a.changed) || compare(a.title, b.title));
}

export const favouritePages = pages => pages
    .filter(page => page.favourite)
    .sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }));

const matches = (page, query) => query.trim().toLocaleLowerCase().split(/\s+/).every(term => page.searchText.includes(term));

export function pagesScreen() {
    let observer;
    let sentinel;

    return {
        all: [],
        items: [],
        favourites: [],
        query: '',
        loaded: false,

        init() {
            onRoute(route => {
                if (route.screen === 'pages') this.load();
            });
            if (location.hash === '#/pages') this.load();
        },

        async load() {
            const { allRecords } = await import('./store.js');
            this.all = recentPages(await allRecords());
            this.loaded = true;
            this.reset();
        },

        reset() {
            this.favourites = this.query.trim() ? [] : favouritePages(this.all);
            this.items = this.filtered().slice(0, BATCH);
            this.observe();
        },

        filtered() {
            return this.all.filter(page => this.query.trim() ? matches(page, this.query) : !page.favourite);
        },

        hasMore() {
            return this.items.length < this.filtered().length;
        },

        loadMore() {
            if (!this.hasMore()) return;
            this.items = this.filtered().slice(0, this.items.length + BATCH);
            this.$nextTick(() => this.observe());
        },

        watch(element) {
            sentinel = element;
            observer = new IntersectionObserver(entries => {
                if (entries.some(entry => entry.isIntersecting)) this.loadMore();
            }, { rootMargin: '200px' });
            this.observe();
        },

        observe() {
            if (!observer || !sentinel) return;
            observer.unobserve(sentinel);
            if (this.hasMore()) observer.observe(sentinel);
        },

        destroy() {
            observer?.disconnect();
        },
    };
}
