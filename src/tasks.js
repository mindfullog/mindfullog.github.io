import { allRecords } from './store.js';
import { openTasks } from './views.js';
import { parse, GLYPHS, PRIORITY_GLYPH } from './signifiers.js';
import { renderMarkdown } from './markdown.js';
import { parseRoute, journalHref } from './route.js';

export function tasksScreen() {
    let loads = 0;

    return {
        items: [],
        loaded: false,

        init() {
            window.addEventListener('hashchange', () => this.show());
            this.show();
        },

        show() {
            if (parseRoute(location.hash).screen === 'tasks') this.load();
        },

        // Read from IndexedDB each time the screen opens: writes made on the Journal are queued ahead of this read.
        async load() {
            const mine = ++loads;
            const [blocks, pages] = await Promise.all([allRecords('block'), allRecords('page')]);
            if (mine !== loads) return;
            this.items = openTasks(blocks, pages).map(({ block, page }) => {
                const { priority, rest } = parse(block.data.text);
                return {
                    id: block.id,
                    glyph: `${priority ? PRIORITY_GLYPH : ''}${GLYPHS['.']}`,
                    html: renderMarkdown(rest),
                    title: page.data.title,
                    href: page.data.kind === 'journal' ? journalHref(page.data.title) : null,
                };
            });
            this.loaded = true;
        },
    };
}
