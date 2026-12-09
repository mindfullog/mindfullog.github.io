// The screen is kept in the URL hash, so Back and Forward work and a reload opens the same screen.
export function parseRoute(hash) {
    if (hash === '#/tasks') return { screen: 'tasks', day: null };
    const marker = filterOf(hash);
    if (marker) return { screen: 'tasks', day: null, marker };
    if (hash === '#/settings') return { screen: 'settings', day: null };
    const day = /^#\/journal\/(\d{4}-\d{2}-\d{2})$/.exec(hash)?.[1];
    return { screen: 'journal', day: day ?? null };
}

export const journalHref = title => `#/journal/${title}`;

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
