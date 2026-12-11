// Keyboard shortcuts (SPEC §8.15). One registry feeds the sequence resolver, the next-key overlay,
// the `?` help overlay and the sidebar tooltips, so a key is written down once.

// Sequences started by a bare root key. A child is a leaf ({ hash } or { action }) or a branch ({ children }).
export const SEQUENCES = {
    g: {
        label: 'Go',
        children: [
            { key: 'j', label: 'Journal', hash: '#/' },
            { key: 'd', label: 'Today', action: 'go-today' },
            { key: 't', label: 'Tasks', hash: '#/tasks' },
            { key: 'p', label: 'Pages', hash: '#/pages' },
            { key: 'c', label: 'Calendar', hash: '#/calendar' },
            { key: 'f', label: 'Future', hash: '#/future' },
            { key: 'h', label: 'Habits', hash: '#/habits' },
            { key: 's', label: 'Settings', hash: '#/settings' },
        ],
    },
};

// Keys that act on their own, listed for the help overlay. `mod` is Cmd on macOS, Ctrl elsewhere.
export const EDITOR = [
    { keys: 'mod+Z', label: 'Undo' },
    { keys: 'mod+Shift+Z', label: 'Redo' },
    { keys: 'mod+Enter', label: 'Toggle task done' },
    { keys: 'Alt+Up / Alt+Down', label: 'Move block up / down' },
    { keys: 'Tab / Shift+Tab', label: 'Indent / outdent' },
];

export const GLOBAL = [
    { keys: 'mod+K', label: 'Search' },
];

export const SEQUENCE_TIMEOUT = 4000;

export const isRoot = key => Object.hasOwn(SEQUENCES, key);

const isBranch = node => Array.isArray(node.children);

// The nodes a sequence can continue with, in display order; [] for an unknown or finished sequence.
export function children(keys) {
    let node = keys.length > 0 && isRoot(keys[0]) ? SEQUENCES[keys[0]] : null;
    for (const key of keys.slice(1)) {
        node = node && isBranch(node) ? node.children.find(child => child.key === key) : null;
    }
    return node && isBranch(node) ? node.children : [];
}

// keys so far -> { type: 'pending' } | { type: 'complete', hash, action } | { type: 'cancel' }
export function resolve(keys) {
    if (keys.length === 0 || !isRoot(keys[0])) return { type: 'cancel' };
    let node = SEQUENCES[keys[0]];
    for (const key of keys.slice(1)) {
        const next = isBranch(node) ? node.children.find(child => child.key === key) : null;
        if (!next) return { type: 'cancel' };
        node = next;
    }
    return isBranch(node) ? { type: 'pending' } : { type: 'complete', hash: node.hash, action: node.action };
}

// "Calendar (g c)": the sidebar title for the leaf that navigates to `hash`.
export function tooltipFor(label, hash) {
    for (const [root, tree] of Object.entries(SEQUENCES)) {
        const leaf = tree.children.find(child => child.hash === hash);
        if (leaf) return `${label} (${root} ${leaf.key})`;
    }
    return label;
}

const TEXT_FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

const typing = element => Boolean(element?.matches?.(TEXT_FIELD));

// Palette, review, audit, timer full screen, calendar event editor and date editor.
const blocking = () => [...document.querySelectorAll('[role="dialog"][aria-modal="true"], [data-testid="date-editor"]')]
    .some(element => !element.closest('[data-shortcut-overlay]') && element.checkVisibility());

const bareKey = event => !event.metaKey && !event.ctrlKey && !event.altKey;

export function shortcuts() {
    return {
        keys: [],
        timer: null,

        get open() {
            return this.keys.length > 0;
        },

        get choices() {
            return children(this.keys);
        },

        get title() {
            return SEQUENCES[this.keys[0]]?.label ?? '';
        },

        reset() {
            clearTimeout(this.timer);
            this.timer = null;
            this.keys = [];
        },

        onKey(event) {
            if (event.key === 'Escape') {
                if (this.open) {
                    event.preventDefault();
                    this.reset();
                }
                return;
            }
            if (event.defaultPrevented || event.isComposing || !bareKey(event)) return;
            if (!this.open && (typing(document.activeElement) || blocking())) return;
            if (!this.open && !isRoot(event.key)) return;
            event.preventDefault();
            const result = resolve([...this.keys, event.key]);
            if (result.type === 'cancel') return this.reset();
            if (result.type === 'pending') {
                this.keys = [...this.keys, event.key];
                clearTimeout(this.timer);
                this.timer = setTimeout(() => this.reset(), SEQUENCE_TIMEOUT);
                return;
            }
            this.reset();
            if (result.action) window.dispatchEvent(new Event(result.action));
            else if (location.hash !== result.hash) location.hash = result.hash;
        },
    };
}
