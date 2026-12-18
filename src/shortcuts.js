// Keyboard shortcuts (SPEC §8.15). One registry feeds the sequence resolver, the next-key overlay,
// the `?` help overlay and the sidebar tooltips, so a key is written down once.

// Window event that opens today's Journal and appends a block holding `detail.text`, caret at its end.
export const NEW_ENTRY = 'new-entry';

// Window event that stars or unstars the open page.
export const TOGGLE_FAVOURITE = 'toggle-favourite';

// Window event that opens the New Page prompt on the Pages screen.
export const NEW_PAGE = 'new-page';

// A root with a `screen` is available only on that screen. A child is a leaf ({ hash } or { action }) or a branch ({ children }). `help` is the Help section that explains a leaf.
export const SEQUENCES = {
    g: {
        label: 'Go',
        children: [
            { key: 'j', label: 'Journal', hash: '#/', help: 'getting-started' },
            { key: 'd', label: 'Today', action: 'go-today', help: 'getting-started' },
            { key: 't', label: 'Tasks', hash: '#/tasks', help: 'tasks' },
            { key: 'p', label: 'Pages', hash: '#/pages', help: 'pages' },
            { key: 'c', label: 'Calendar', hash: '#/calendar', help: 'future-calendar-habits' },
            { key: 'f', label: 'Future', hash: '#/future', help: 'future-calendar-habits' },
            { key: 'h', label: 'Habits', hash: '#/habits', help: 'future-calendar-habits' },
            { key: 's', label: 'Settings', hash: '#/settings', help: 'sync' },
            { key: '/', label: 'Help', hash: '#/help', help: 'shortcuts' },
        ],
    },
    n: {
        label: 'New',
        children: [
            { key: 't', label: 'Task', action: NEW_ENTRY, text: '. ', help: 'signifiers' },
            { key: 'p', label: 'Priority task', action: NEW_ENTRY, text: '* . ', help: 'signifiers' },
            { key: 'e', label: 'Event', action: NEW_ENTRY, text: 'o ', help: 'signifiers' },
            { key: 'n', label: 'Note', action: NEW_ENTRY, text: '- ', help: 'signifiers' },
            { key: 'i', label: 'Idea', action: NEW_ENTRY, text: '! ', help: 'signifiers' },
            { key: 'h', label: 'Habit entry', action: NEW_ENTRY, text: '= ', help: 'future-calendar-habits' },
            { key: 's', label: 'Scheduled', action: NEW_ENTRY, text: '< ', help: 'dates' },
            { key: 'f', label: 'Focus timer', action: NEW_ENTRY, text: '/pomo ', help: 'timers' },
            { key: 'm', label: 'Meditation timer', action: NEW_ENTRY, text: '/med ', help: 'timers' },
            { key: 'g', label: 'Page', action: NEW_PAGE, help: 'pages' },
        ],
    },
    p: {
        label: 'Page',
        screen: 'page',
        children: [
            { key: 's', label: 'Star', action: TOGGLE_FAVOURITE, help: 'pages' },
        ],
    },
};

// `mod` is Cmd on macOS, Ctrl elsewhere.
export const EDITOR = [
    { keys: 'mod+Z', label: 'Undo' },
    { keys: 'mod+Shift+Z', label: 'Redo' },
    { keys: 'mod+Enter', label: 'Toggle task done' },
    { keys: 'Alt+Up / Alt+Down', label: 'Move block up / down' },
    { keys: 'Tab / Shift+Tab', label: 'Indent / outdent' },
];

export const GLOBAL = [
    { keys: '?', label: 'This overlay' },
    { keys: 'mod+K', label: 'Search' },
];

export const SEQUENCE_TIMEOUT = 4000;

// In-editor leader (SPEC §8.15): a modifier that starts a sequence while the caret is in a block. Kept per device.
export const LEADER_KEY = 'shortcut-leader';
export const DEFAULT_LEADER = 'alt';
export const LEADERS = [
    { id: 'alt', label: 'Alt+g / Alt+n / Alt+p' },
    { id: 'ctrl-semicolon', label: 'Ctrl+;' },
    { id: 'ctrl-d', label: 'Ctrl+d (as ~/diary; replaces forward delete on macOS and bookmark elsewhere, inside blocks)' },
    { id: 'off', label: 'Off (Esc leaves the block, then the bare keys)' },
];

export const isLeader = id => LEADERS.some(leader => leader.id === id);

export function readLeader(storage = globalThis.localStorage) {
    try {
        const stored = storage?.getItem(LEADER_KEY);
        return isLeader(stored) ? stored : DEFAULT_LEADER;
    } catch {
        return DEFAULT_LEADER;
    }
}

const onlyModifier = (event, modifier) => event[modifier] && ['altKey', 'ctrlKey', 'metaKey'].every(other => other === modifier || !event[other]);

// The keys a leader press starts with: ['g'] or ['n'] for Alt+g / Alt+n, [] for a leader that is followed by the root,
// or null when `event` is not the chosen leader. Matched on `event.code`, since Option on macOS changes `event.key`.
export function leaderKeys(event, leader, screen) {
    if (leader === 'alt' && onlyModifier(event, 'altKey') && !event.shiftKey) {
        if (event.code === 'KeyG') return ['g'];
        if (event.code === 'KeyN') return ['n'];
        if (event.code === 'KeyP' && isRoot('p', screen)) return ['p'];
    }
    if (leader === 'ctrl-semicolon' && onlyModifier(event, 'ctrlKey') && event.code === 'Semicolon') return [];
    if (leader === 'ctrl-d' && onlyModifier(event, 'ctrlKey') && !event.shiftKey && event.code === 'KeyD') return [];
    return null;
}

// How the bare sequence `keys` ("g c") is typed with the caret in a block.
export function inBlockKeys(keys, leader) {
    const [root, ...rest] = keys.split(' ');
    if (leader === 'alt') return [`Alt+${root}`, ...rest].join(' ');
    if (leader === 'ctrl-semicolon') return `Ctrl+; ${keys}`;
    if (leader === 'ctrl-d') return `Ctrl+d ${keys}`;
    return 'Esc first';
}

export const isRoot = (key, screen) => Object.hasOwn(SEQUENCES, key) && (SEQUENCES[key].screen ?? screen) === screen;

export const roots = screen => Object.entries(SEQUENCES).filter(([key]) => isRoot(key, screen)).map(([key, tree]) => ({ key, label: tree.label }));

const isBranch = node => Array.isArray(node.children);

export function children(keys, screen) {
    let node = keys.length > 0 && isRoot(keys[0], screen) ? SEQUENCES[keys[0]] : null;
    for (const key of keys.slice(1)) {
        node = node && isBranch(node) ? node.children.find(child => child.key === key) : null;
    }
    return node && isBranch(node) ? node.children : [];
}

// keys so far -> { type: 'pending' } | { type: 'complete', hash, action, text? } | { type: 'cancel' }
export function resolve(keys, screen) {
    if (keys.length === 0 || !isRoot(keys[0], screen)) return { type: 'cancel' };
    let node = SEQUENCES[keys[0]];
    for (const key of keys.slice(1)) {
        const next = isBranch(node) ? node.children.find(child => child.key === key) : null;
        if (!next) return { type: 'cancel' };
        node = next;
    }
    return isBranch(node) ? { type: 'pending' } : { type: 'complete', hash: node.hash, action: node.action, ...(node.text !== undefined && { text: node.text }) };
}

// "Calendar (g c · in a block: Alt+g c)": the sidebar title for the leaf that navigates to `hash`.
export function tooltipFor(label, hash, leader) {
    for (const [root, tree] of Object.entries(SEQUENCES)) {
        const leaf = tree.children.find(child => child.hash === hash);
        if (!leaf) continue;
        const keys = `${root} ${leaf.key}`;
        return leader ? `${label} (${keys} · in a block: ${inBlockKeys(keys, leader)})` : `${label} (${keys})`;
    }
    return label;
}

export const isApplePlatform = platform => /Mac|iPhone|iPad/.test(platform);

export const modLabel = platform => (isApplePlatform(platform) ? 'Cmd' : 'Ctrl');

export const formatKeys = (keys, platform) => keys
    .replace(/\bmod\b/g, modLabel(platform))
    .replace(/\bUp\b/g, '↑')
    .replace(/\bDown\b/g, '↓');

const leaves = (node, path) => (Array.isArray(node.children)
    ? node.children.flatMap(child => leaves(child, [...path, child.key]))
    : [{ keys: path.join(' '), label: node.label, help: node.help }]);

export function helpGroups(platform) {
    const sequences = Object.entries(SEQUENCES).map(([root, tree]) => ({
        title: tree.label,
        rows: tree.children.flatMap(child => leaves(child, [root, child.key])),
    }));
    const plain = rows => rows.map(row => ({ keys: formatKeys(row.keys, platform), label: row.label, help: 'shortcuts' }));
    return [...sequences, { title: 'Editor', rows: plain(EDITOR) }, { title: 'Global', rows: plain(GLOBAL) }];
}

const TEXT_FIELD = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

const typing = element => Boolean(element?.matches?.(TEXT_FIELD));

// The leader works only in a block's editor, not in other fields such as the page title.
const blockEditor = element => Boolean(element?.matches?.('textarea.block-text'));

// Palette, review, audit, timer full screen, calendar event editor and date editor.
const blocking = () => [...document.querySelectorAll('[role="dialog"][aria-modal="true"], [data-testid="date-editor"]')]
    .some(element => !element.closest('[data-shortcut-overlay]') && element.checkVisibility());

const bareKey = event => !event.metaKey && !event.ctrlKey && !event.altKey;

export function shortcuts() {
    return {
        keys: [],
        // True after a leader that is followed by the root (Ctrl+; or Ctrl+d), before the root is pressed.
        leading: false,
        timer: null,
        help: false,
        helpOpener: null,

        get open() {
            return this.leading || this.keys.length > 0;
        },

        get choices() {
            return this.keys.length === 0 ? roots(this.screen) : children(this.keys, this.screen);
        },

        get title() {
            return SEQUENCES[this.keys[0]]?.label ?? 'Shortcut';
        },

        get screen() {
            return this.$store.screen.value;
        },

        get leader() {
            return this.$store.shortcutLeader.value;
        },

        get inBlock() {
            return this.leader === 'off' ? 'Esc first' : `${inBlockKeys('n t', this.leader)} (new task)`;
        },

        get groups() {
            return helpGroups(navigator.platform);
        },

        openHelp() {
            if (!matchMedia('(pointer: fine)').matches) return;
            this.helpOpener = document.activeElement;
            this.help = true;
            this.$nextTick(() => this.$refs.help.focus());
        },

        // A row links to its Help section, which takes focus (help.js) instead of the opener. A link to the section
        // already in the hash fires no hashchange, so Help is asked to scroll there.
        followHelp(section) {
            this.helpOpener = null;
            this.closeHelp();
            if (location.hash === `#/help/${section}`) window.dispatchEvent(new CustomEvent('help-jump', { detail: section }));
        },

        closeHelp() {
            this.help = false;
            this.helpOpener?.focus?.();
            this.helpOpener = null;
        },

        reset() {
            clearTimeout(this.timer);
            this.timer = null;
            this.keys = [];
            this.leading = false;
        },

        wait() {
            clearTimeout(this.timer);
            this.timer = setTimeout(() => this.reset(), SEQUENCE_TIMEOUT);
        },

        onKey(event) {
            if (this.help) {
                if (event.key === 'Tab') {
                    // Focus cycles through the row links and stays inside the overlay.
                    event.preventDefault();
                    const links = [...this.$refs.help.querySelectorAll('a')];
                    const at = links.indexOf(document.activeElement);
                    const next = at === -1 ? (event.shiftKey ? links.length - 1 : 0) : (at + (event.shiftKey ? -1 : 1) + links.length) % links.length;
                    links[next]?.focus();
                } else if (event.key === '?' || event.key === 'Escape') {
                    event.preventDefault();
                    this.closeHelp();
                } else if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
                    this.closeHelp();
                }
                return;
            }
            if (event.key === 'Escape') {
                if (this.open) {
                    event.preventDefault();
                    this.reset();
                }
                return;
            }
            // A key the editor handled (Enter, Tab, undo …) ends a sequence a leader started.
            if (event.defaultPrevented || event.isComposing) {
                if (this.open) this.reset();
                return;
            }
            if (!this.open && blockEditor(document.activeElement) && !blocking()) {
                const started = leaderKeys(event, this.leader, this.screen);
                if (started === null) return;
                event.preventDefault();
                this.keys = started;
                this.leading = started.length === 0;
                return this.wait();
            }
            // After a leader the caret is still in the block, so the next keys are taken here and not typed.
            if (!bareKey(event) || (!this.open && typing(document.activeElement)) || blocking()) {
                if (this.open) this.reset();
                return;
            }
            if (event.key === '?' && !this.open) {
                if (!matchMedia('(pointer: fine)').matches) return;
                event.preventDefault();
                return this.openHelp();
            }
            if (!this.open && !isRoot(event.key, this.screen)) return;
            event.preventDefault();
            const result = resolve([...this.keys, event.key], this.screen);
            if (result.type === 'cancel') return this.reset();
            if (result.type === 'pending') {
                this.keys = [...this.keys, event.key];
                this.leading = false;
                return this.wait();
            }
            this.reset();
            if (result.action) window.dispatchEvent(new CustomEvent(result.action, { detail: { text: result.text } }));
            else if (location.hash !== result.hash) location.hash = result.hash;
        },
    };
}
