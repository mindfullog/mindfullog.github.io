// The screen is kept in the URL hash, so Back and Forward work and a reload opens the same screen.
export function parseRoute(hash) {
    if (hash === '#/tasks') return { screen: 'tasks', day: null };
    if (hash === '#/settings') return { screen: 'settings', day: null };
    const day = /^#\/journal\/(\d{4}-\d{2}-\d{2})$/.exec(hash)?.[1];
    return { screen: 'journal', day: day ?? null };
}

export const journalHref = title => `#/journal/${title}`;
