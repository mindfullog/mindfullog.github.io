import { getRecord } from './store.js';
import { getClock, ensurePage, writer } from './session.js';
import { normaliseTitle, pageKind } from './records.js';
import { parse } from './signifiers.js';
import { journalHref, pageHref } from './route.js';
import { moveSelection } from './editor.js';
import { searchIndex } from './search.js';

const hrefOf = title => (pageKind(title) === 'journal' ? journalHref(title) : pageHref(title));

// The rows of the palette for a query: matching pages, then matching blocks, then "Create page" unless a page already has
// that title. `titles` maps the page id of every block found to that page's title; a block whose page is unknown is left out.
export function paletteItems({ query, pages, blocks, titles }) {
    const title = query.trim();
    if (title === '') return [];
    const items = pages.map(page => ({ type: 'page', label: page.title, href: hrefOf(page.title) }));
    for (const block of blocks) {
        const where = titles.get(block.pageId);
        if (where === undefined) continue;
        items.push({ type: 'block', label: parse(block.text).rest, detail: where, blockId: block.id, href: hrefOf(where) });
    }
    if (!pages.some(page => normaliseTitle(page.title) === normaliseTitle(title))) {
        items.push({ type: 'create', label: `Create page '${title}'`, title, href: pageHref(title) });
    }
    return items;
}

// Cmd-K on macOS, Ctrl-K elsewhere: Ctrl-K on a Mac is the editor's "kill line".
export function isPaletteKey(event, platform) {
    if (event.key.toLowerCase() !== 'k') return false;
    return /Mac|iPhone|iPad/.test(platform) ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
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
            if (mine !== searching) return;
            this.items = paletteItems({ query: this.query, pages, blocks, titles });
            this.index = 0;
        },

        async choose(index) {
            const item = this.items[index];
            if (!item) return;
            if (item.type === 'create') await ensurePage(item.title, await getClock(), writer(() => {}));
            this.hide();
            if (location.hash !== item.href) location.hash = item.href;
            if (item.type === 'block') revealBlock(item.blockId);
        },
    };
}
