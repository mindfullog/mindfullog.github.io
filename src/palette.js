import { getRecord, blocksOfPage, allRecords } from './store.js';
import { getClock, ensurePage, writer, commit, sync } from './session.js';
import { normaliseTitle, newBlock, orderBetween, pageId } from './records.js';
import { isApplePlatform, TOGGLE_FAVOURITE } from './shortcuts.js';
import { pad } from './dates.js';
import { parse } from './signifiers.js';
import { titleHref, parseRoute } from './route.js';
import { favouriteId, isStarred } from './favourites.js';
import { moveSelection } from './editor.js';
import { searchIndex, searchReady } from './search.js';
import { recentPages } from './pages.js';

// What the Android share sheet sends (Web Share Target, GET) as the text of one block: the shared text, then the URL
// unless the text has it already. A bare URL with a title becomes a link. Empty when nothing was shared.
export function sharedText(params) {
    const [title, text, url] = ['title', 'text', 'url'].map(name => (params.get(name) ?? '').trim());
    const body = [text, url && !text.includes(url) ? url : ''].filter(Boolean).join('\n');
    if (title && /^https?:\/\/\S+$/.test(body)) return `[${title.replace(/[[\]]/g, '\\$&')}](${body})`;
    return body || title;
}

// The rows of the palette for a query: matching pages, then matching blocks, then "Create page" unless a page already has
// that title or the title cannot be linked. `titles` maps the page id of every block found to that page's title; a block
// whose page is unknown is left out. `starred` is whether the open page is a favourite, and is undefined off the page screen.
// While `sharing`, the palette picks the page that shared text goes to: only pages and "Create page". With no query yet
// it lists the `recent` pages, so an existing page can be picked without typing.
export function paletteItems({ query, pages, blocks, titles, starred, sharing = false, recent = [], today = new Date() }) {
    const title = query.replace(/\s+/g, ' ').trim();
    if (title === '') return sharing ? recent.map(page => ({ type: 'page', label: page.title, href: titleHref(page.title) })) : [];
    if (sharing) return [...pages.map(page => ({ type: 'page', label: page.title, href: titleHref(page.title) })), ...createItem(title, pages)];
    // `/goal text` adds a monthly goal to the current month page (SPEC §8.6).
    const goal = /^\/goal\s+(.+)$/.exec(title)?.[1];
    if (goal) {
        const month = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
        return [{ type: 'goal', label: `Add goal '${goal}' to ${month}`, text: `. ${goal}`, title: month, href: titleHref(month) }];
    }
    const review = /^\/review\s+(week|month)$/i.exec(title)?.[1].toLowerCase();
    if (review) return [{ type: 'review', label: `Review ${review}`, kind: review }];
    if (/^\/audit$/i.test(title)) return [{ type: 'audit', label: 'Link audit' }];
    if (starred !== undefined && /^\/favourite$/i.test(title)) return [{ type: 'favourite', label: starred ? 'Remove from favourites' : 'Add to favourites' }];
    const items = title.length >= 2 && 'devices'.startsWith(title.toLowerCase()) ? [{ type: 'screen', label: 'Devices', href: '#/devices' }] : [];
    items.push(...pages.map(page => ({ type: 'page', label: page.title, href: titleHref(page.title) })));
    for (const block of blocks) {
        const where = titles.get(block.pageId);
        if (where === undefined) continue;
        items.push({ type: 'block', label: parse(block.text).rest, detail: where, blockId: block.id, href: titleHref(where) });
    }
    items.push(...createItem(title, pages));
    return items;
}

function createItem(title, pages) {
    if (/[[\]]/.test(title) || pages.some(page => normaliseTitle(page.title) === normaliseTitle(title))) return [];
    return [{ type: 'create', label: `Create page '${title}'`, title, href: titleHref(title) }];
}

// Cmd-K on macOS, Ctrl-K elsewhere: Ctrl-K on a Mac is the editor's "kill line".
export function isPaletteKey(event, platform) {
    if (event.key.toLowerCase() !== 'k') return false;
    return isApplePlatform(platform) ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
}

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

// The block is on screen once its page has rendered; clicking its text puts the caret in it, the way a person would.
async function revealBlock(id) {
    for (let waited = 0; waited < 3000; waited += 50) {
        const row = [...document.querySelectorAll(`[data-key="${id}"]`)].find(element => element.offsetParent !== null);
        if (row) {
            row.scrollIntoView({ block: 'center' });
            row.querySelector('.block-view')?.click();
            return;
        }
        await pause(50);
    }
}

// A goal or shared text goes last among the top-level blocks of its page, as one undo step.
async function appendToPage({ title, text }) {
    const clock = await getClock();
    const save = writer(() => {});
    await ensurePage(title, clock, save);
    const last = (await blocksOfPage(pageId(title))).filter(block => block.data.parentId === null).map(block => block.data.order).sort().pop() ?? null;
    const record = newBlock({ pageId: pageId(title), parentId: null, order: orderBetween(last, null), text, createdAt: new Date().toISOString() }, clock.tick());
    commit(save, [[undefined, record]]);
    sync([record], null);
    return record;
}

// Text shared into the app at startup: the palette opens with it as soon as it is set up.
let sharedOnStart = '';
export const shareOnStart = text => { sharedOnStart = text; };

const RECENT = 30;

// The pages offered for shared text before anything is typed: favourites, then the most recently changed.
export const sharePages = records => {
    const pages = recentPages(records);
    return [...pages.filter(page => page.favourite), ...pages.filter(page => !page.favourite)].slice(0, RECENT);
};

export function palette() {
    let searching = 0;
    let recent = [];

    return {
        open: false,
        query: '',
        items: [],
        index: 0,
        shared: '',

        init() {
            if (sharedOnStart) this.show(sharedOnStart);
            sharedOnStart = '';
        },

        show(shared = '') {
            this.shared = shared;
            this.open = true;
            this.query = '';
            this.items = [];
            this.index = 0;
            recent = [];
            if (shared) allRecords().then(records => { recent = sharePages(records); }, () => {}).then(() => this.search());
            // x-show can still hide the field on the next tick, when the palette opens again soon after closing.
            const focus = () => this.$refs.field.focus();
            this.$nextTick(() => {
                focus();
                if (document.activeElement !== this.$refs.field) requestAnimationFrame(focus);
            });
        },

        hide() {
            this.open = false;
            this.shared = '';
        },

        onKey(event) {
            if (isPaletteKey(event, navigator.platform)) {
                event.preventDefault();
                if (this.open) this.hide();
                else this.show();
            } else if (event.key === 'Escape' && this.open) {
                event.preventDefault();
                this.hide();
            }
        },

        onFieldKey(event) {
            if (event.isComposing) return;
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                if (this.items.length > 0) this.index = moveSelection(this.index, this.items.length, event.key === 'ArrowDown' ? 1 : -1);
                this.$nextTick(() => this.$root.querySelector('[data-palette-item][aria-selected=true]')?.scrollIntoView({ block: 'nearest' }));
            } else if (event.key === 'Enter') {
                event.preventDefault();
                this.choose(this.index);
            }
        },

        async search() {
            const mine = ++searching;
            await searchReady;
            const sharing = Boolean(this.shared);
            const pages = searchIndex.pages(this.query);
            const blocks = sharing ? [] : searchIndex.blocks(this.query);
            const titles = new Map();
            await Promise.all([...new Set(blocks.map(block => block.pageId))].map(async id => {
                const record = await getRecord(id);
                if (record && !record.deleted) titles.set(id, record.data.title);
            }));
            const route = parseRoute(location.hash);
            const onPage = route.screen === 'page';
            const starred = onPage ? isStarred(await getRecord(favouriteId(pageId(route.title)))) : undefined;
            if (mine !== searching) return;
            this.items = paletteItems({ query: this.query, pages, blocks, titles, starred, sharing, recent });
            this.index = 0;
        },

        async choose(index) {
            const item = this.items[index];
            if (!item) return;
            if (item.type === 'create') await ensurePage(item.title, await getClock(), writer(() => {}));
            if (item.type === 'goal') await appendToPage(item);
            const added = this.shared ? await appendToPage({ title: item.title ?? item.label, text: this.shared }) : null;
            this.hide();
            if (item.type === 'favourite') {
                window.dispatchEvent(new CustomEvent(TOGGLE_FAVOURITE));
                return;
            }
            if (item.type === 'review' || item.type === 'audit') {
                window.dispatchEvent(new CustomEvent(`open-${item.type}`, item.kind ? { detail: { kind: item.kind } } : undefined));
                return;
            }
            if (location.hash !== item.href) location.hash = item.href;
            if (item.type === 'block') revealBlock(item.blockId);
            if (added) revealBlock(added.id);
        },
    };
}
