import { pageKind, journalTitle } from './records.js';
import { isSection } from './help.js';

// The screen is kept in the URL hash, so Back and Forward work and a reload opens the same screen.
// A route may end in `?block=<id>`, the block to open and focus on its page.
export function parseRoute(hash) {
    const at = hash.indexOf('?');
    if (at === -1) return parsePath(hash);
    const block = new URLSearchParams(hash.slice(at + 1)).get('block');
    const route = parsePath(hash.slice(0, at));
    return block && (route.screen === 'journal' || route.screen === 'page') ? { ...route, block } : route;
}

function parsePath(hash) {
    if (hash === '#/tasks') return { screen: 'tasks', day: null };
    if (hash === '#/pages') return { screen: 'pages', day: null };
    const marker = filterOf(hash);
    if (marker) return { screen: 'tasks', day: null, marker };
    if (hash === '#/calendar') return { screen: 'calendar', day: null };
    if (hash === '#/habits') return { screen: 'habits', day: null };
    if (hash === '#/devices') return { screen: 'devices', day: null };
    if (hash === '#/settings') return { screen: 'settings', day: null };
    // An unknown section opens Help at the top.
    const help = /^#\/help(?:\/([^/]+))?$/.exec(hash);
    if (help) return { screen: 'help', day: null, section: isSection(help[1]) ? help[1] : null };
    // The Future Log of a year is the page `future/YYYY`; without a year it is this year's.
    const future = /^#\/future(?:\/(\d{4}))?$/.exec(hash);
    if (future) return { screen: 'page', day: null, title: `future/${future[1] ?? new Date().getFullYear()}` };
    const day = /^#\/journal\/(\d{4}-\d{2}-\d{2})$/.exec(hash)?.[1];
    // The Journal feed only runs back from today, so a day after today opens as a page, which has its Scheduled here.
    if (day) return day > journalTitle(new Date()) ? { screen: 'page', day: null, title: day } : { screen: 'journal', day };
    const encoded = /^#\/page\/(.+)$/.exec(hash)?.[1];
    if (encoded) {
        try {
            const title = decodeURIComponent(encoded).trim();
            if (title) return { screen: 'page', day: null, title };
        } catch {
            // Falls through to the Journal.
        }
    }
    return { screen: 'journal', day: null };
}

export const journalHref = title => `#/journal/${title}`;

// `/` stays readable in the URL. The characters that encodeURIComponent leaves alone but that would end a markdown link destination are escaped too.
export const pageHref = title => `#/page/${title.split('/').map(part => encodeURIComponent(part).replace(/[!'()*]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)).join('/')}`;

export const futureHref = year => `#/future/${year}`;

// Where a link to the page called `title` goes: a journal day opens as a day, a future page as its Future Log, any other page as a page.
export function titleHref(title) {
    const kind = pageKind(title);
    if (kind === 'journal') return journalHref(title);
    return kind === 'future' ? futureHref(title.trim().slice('future/'.length)) : pageHref(title);
}

// Opens the block `id` on the page called `title`: the page opens, unfolds the block's ancestors and focuses it.
export const blockHref = (title, id) => `${titleHref(title)}?block=${encodeURIComponent(id)}`;

// The Tasks screen filtered by a marker such as `@home`, which is part of the hash so a reload keeps it.
export const tasksHref = marker => `#/tasks/${encodeURIComponent(marker)}`;

function filterOf(hash) {
    const encoded = /^#\/tasks\/([^/]+)$/.exec(hash)?.[1];
    if (encoded === undefined) return null;
    try {
        const marker = decodeURIComponent(encoded);
        return /^[@+]\S+$/.test(marker) ? marker : null;
    } catch {
        return null;
    }
}
