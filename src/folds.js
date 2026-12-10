const KEY = 'folds';

// Collapse state is a per-device view preference, not page content: it is kept in localStorage, not in records.
// Storage can be unavailable (private windows), so every access falls back to defaults.
function read() {
    try {
        return JSON.parse(localStorage.getItem(KEY)) ?? {};
    } catch {
        return {};
    }
}

export function foldState() {
    return read();
}

export function saveFold(id, folded) {
    try {
        localStorage.setItem(KEY, JSON.stringify({ ...read(), [id]: folded }));
    } catch {
        // the fold still applies until the page is closed
    }
}

// Mixin for a panel with a collapsible body: `folded` starts from the saved state, else `initial`.
export function foldable(id, initial = false) {
    return {
        folded: read()[id] ?? initial,
        toggleFold() {
            this.folded = !this.folded;
            saveFold(id, this.folded);
        },
    };
}
