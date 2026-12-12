import { getRecord, blocksOfPage } from './store.js';
import { getClock, ensurePage, writer, commit, sync } from './session.js';
import { normaliseTitle, newBlock, orderBetween, pageId } from './records.js';
import { isApplePlatform, TOGGLE_FAVOURITE } from './shortcuts.js';
import { pad } from './dates.js';
import { parse } from './signifiers.js';
import { titleHref, parseRoute } from './route.js';
import { favouriteId } from './favourites.js';
import { moveSelection } from './editor.js';
import { searchIndex } from './search.js';

// The rows of the palette for a query: matching pages, then matching blocks, then "Create page" unless a page already has
// that title or the title cannot be linked. `titles` maps the page id of every block found to that page's title; a block
// whose page is unknown is left out. `starred` is whether the open page is a favourite, and is undefined off the page screen.
export function paletteItems({ query, pages, blocks, titles, starred, today = new Date() }) {
    const title = query.replace(/\s+/g, ' ').trim();
    if (title === '') return [];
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
    if (!/[[\]]/.test(title) && !pages.some(page => normaliseTitle(page.title) === normaliseTitle(title))) {
        items.push({ type: 'create', label: `Create page '${title}'`, title, href: titleHref(title) });
    }
    return items;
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

// The goal goes last among the top-level blocks of its month page, as one undo step.
async function addGoal({ title, text }) {
    const clock = await getClock();
    const save = writer(() => {});
    await ensurePage(title, clock, save);
    const last = (await blocksOfPage(pageId(title))).filter(block => block.data.parentId === null).map(block => block.data.order).sort().pop() ?? null;
    const record = newBlock({ pageId: pageId(title), parentId: null, order: orderBetween(last, null), text, createdAt: new Date().toISOString() }, clock.tick());
    commit(save, [[undefined, record]]);
    sync([record], null);
}

export function palette() {
    let searching = 0;

    return {
        open: false,
        query: '',
        items: [],
        index: 0,

        show() {
            this.open = true;
            this.query = '';
            this.items = [];
            this.index = 0;
            this.$nextTick(() => this.$refs.field.focus());
        },

        hide() {
            this.open = false;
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
            const pages = searchIndex.pages(this.query);
            const blocks = searchIndex.blocks(this.query);
            const titles = new Map();
            await Promise.all([...new Set(blocks.map(block => block.pageId))].map(async id => {
                const record = await getRecord(id);
                if (record && !record.deleted) titles.set(id, record.data.title);
            }));
            const route = parseRoute(location.hash);
            const star = route.screen === 'page' ? await getRecord(favouriteId(pageId(route.title))) : undefined;
            const starred = route.screen === 'page' ? Boolean(star) && !star.deleted : undefined;
            if (mine !== searching) return;
            this.items = paletteItems({ query: this.query, pages, blocks, titles, starred });
            this.index = 0;
        },

        async choose(index) {
            const item = this.items[index];
            if (!item) return;
            if (item.type === 'create') await ensurePage(item.title, await getClock(), writer(() => {}));
            if (item.type === 'goal') await addGoal(item);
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
        },
    };
}
