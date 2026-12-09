import { pageKind, journalTitle } from './records.js';

// The screen is kept in the URL hash, so Back and Forward work and a reload opens the same screen.
export function parseRoute(hash) {
    if (hash === '#/tasks') return { screen: 'tasks', day: null };
    const marker = filterOf(hash);
    if (marker) return { screen: 'tasks', day: null, marker };
    if (hash === '#/calendar') return { screen: 'calendar', day: null };
    if (hash === '#/settings') return { screen: 'settings', day: null };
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

// Where a link to the page called `title` goes: a journal day opens as a day, any other page as a page.
export const titleHref = title => (pageKind(title) === 'journal' ? journalHref(title) : pageHref(title));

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
