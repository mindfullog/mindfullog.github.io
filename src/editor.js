import { journalTitle, orderBetween } from './records.js';
import { compare } from './hlc.js';
import getCaretCoordinates from '../vendor/textarea-caret.esm.js';
import { GLYPHS, PRIORITY_GLYPH, parse, withSignifier, togglePriority, toggleTask, holdsOnlySignifier, findLinks } from './signifiers.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function pageHeading(date) {
    return { title: journalTitle(date), weekday: WEEKDAYS[date.getDay()] };
}

export function orderAfter(orders, index) {
    return orderBetween(orders[index] ?? null, orders[index + 1] ?? null);
}

export function sortBlocks(blocks) {
    return [...blocks].sort((a, b) => compare(a.data.order, b.data.order) || compare(a.id, b.id));
}

export function focusAfterDelete(keys, key) {
    const index = keys.indexOf(key);
    return keys[index - 1] ?? keys[index + 1] ?? null;
}

export function keyAction(event, text) {
    if (event.isComposing) return null;
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'z') return event.shiftKey ? 'redo' : 'undo';
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key === 'Enter') return toggleTask(text) === null ? null : 'toggleTask';
    if (event.ctrlKey || event.metaKey) return null;
    if (event.altKey) {
        if (event.shiftKey) return null;
        return event.key === 'ArrowUp' ? 'moveUp' : event.key === 'ArrowDown' ? 'moveDown' : null;
    }
    if (event.key === 'Tab') return event.shiftKey ? 'outdent' : 'indent';
    if (event.shiftKey) return null;
    if (event.key === 'Enter') {
        if (holdsOnlySignifier(text)) return 'clearSignifier';
        return toggleTask(text) === null ? 'newBlock' : 'newTask';
    }
    if (event.key === 'Backspace' && text === '') return 'deleteBlock';
    return null;
}

export function gutterTime(createdAt) {
    const date = new Date(createdAt);
    if (createdAt === undefined || Number.isNaN(date.getTime())) return '';
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function autosize(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
}

export function restoreCaret(textarea, start, end) {
    if (!textarea || document.activeElement === textarea) return;
    textarea.focus();
    textarea.setSelectionRange(start, end);
}

export function focusEditor(textarea, caret = 'end') {
    textarea.focus();
    const at = caret === 'end' ? textarea.value.length : typeof caret === 'number' ? Math.min(caret, textarea.value.length) : 0;
    textarea.setSelectionRange(at, at);
    autosize(textarea);
}

const ALIASES = [
    { name: 'note', signifier: '-' },
    { name: 'task', signifier: '.' },
    { name: 'done', signifier: 'x' },
    { name: 'migrate', signifier: '>' },
    { name: 'schedule', signifier: '<' },
    { name: 'cancel', signifier: '~' },
    { name: 'event', signifier: 'o' },
    { name: 'idea', signifier: '!' },
    { name: 'priority', priority: true },
    { name: 'habit', signifier: '=', continues: true },
    { name: 'move', move: true },
    { name: 'pomo', command: true },
    { name: 'med', command: true },
    { name: 'date', date: 'day' },
    { name: 'future', date: 'month' },
].map(alias => ({ ...alias, label: `/${alias.name}`, glyph: alias.move ? '\u2192' : alias.command ? '\u23F1' : alias.date ? GLYPHS['<'] : alias.priority ? PRIORITY_GLYPH : GLYPHS[alias.signifier] }));

// Page search for `[[` and `#`: the pages `sources.pages(query)` finds, then "Create page" for the query itself. An item is
// { title, label, glyph }; an empty query offers nothing.
function suggestPages(query, sources) {
    const title = query.trim();
    if (title === '') return [];
    const pages = (sources.pages?.(title) ?? []).map(page => ({ title: page.title, label: page.title, glyph: '' }));
    return [...pages, { title, label: `Create page '${title}'`, glyph: '+' }];
}

// `#title` when that reads back as one tag, `#[[title]]` when it has spaces or characters a tag cannot hold.
function tagFor(title) {
    const [link] = findLinks(`#${title}`);
    return link && link.title === title && link.end === title.length + 1 ? `#${title}` : `#[[${title}]]`;
}

// Autocomplete modes. `pattern` runs on the line before the caret: group 1 is what must precede the trigger, group 2 the query.
// The first mode that matches wins, so `/move ` and `[[` are checked before the `#` inside an unclosed link.
const MODES = {
    // `/move ` followed by a page title, which may hold spaces. Accepting removes all of it and names the page to move the block to.
    move: {
        pattern: /(^| )\/move (.*)$/,
        suggest: suggestPages,
        accept(text, start, caret, page) {
            const before = text.slice(0, start).replace(/ $/, '');
            return { text: before + text.slice(caret), caret: before.length, move: page.title };
        },
    },
    link: {
        pattern: /()\[\[([^[\]\n]*)$/,
        suggest: suggestPages,
        // `[[` came with its `]]` already after the caret; the result takes it over and the caret goes after it.
        accept(text, start, caret, page) {
            const after = text.slice(caret).replace(/^\]\]/, '');
            const link = `[[${page.title}]]`;
            return { text: text.slice(0, start) + link + after, caret: start + link.length };
        },
    },
    tag: {
        pattern: /(^| )#([^\s#[\]]*)$/,
        suggest: suggestPages,
        accept(text, start, caret, page) {
            const tag = tagFor(page.title);
            return { text: text.slice(0, start) + tag + text.slice(caret), caret: start + tag.length };
        },
    },
    actions: {
        pattern: /(^| )\/(\S*)$/,
        suggest(query) {
            const needle = query.toLowerCase();
            const rank = alias => (alias.name.startsWith(needle) ? 0 : alias.name.includes(needle) ? 1 : 2);
            return ALIASES.filter(alias => rank(alias) < 2).sort((a, b) => rank(a) - rank(b));
        },
        // Removes `/query` and rewrites the prefix of the block; the prefix sits before the trigger, so the caret shifts by the change in length.
        accept(text, start, caret, alias) {
            if (alias.move || alias.command) {
                const typed = `/${alias.name} `;
                if (text.startsWith(typed, start)) return { text, caret, continues: true };
                return { text: `${text.slice(0, start)}${typed}${text.slice(caret)}`, caret: start + typed.length, continues: true };
            }
            // A note has no date, so /date makes it a task, and /future always makes a `<` block for the Future Log.
            if (alias.date) {
                const before = text.slice(0, start).replace(/ $/, '');
                const without = before + text.slice(caret);
                const signifier = alias.date === 'month' ? '<' : parse(without).signifier === '-' ? '.' : null;
                const result = signifier ? withSignifier(without, signifier) : without;
                return { text: result, caret: before.length + result.length - without.length, editDate: alias.date };
            }
            const without = text.slice(0, start) + text.slice(caret);
            const result = alias.priority ? togglePriority(without) : withSignifier(without, alias.signifier);
            return { text: result, caret: start + result.length - without.length, ...(alias.continues && { continues: true }) };
        },
    },
    // `= ` at the start of the block (after an optional priority star) and a habit name from `sources.habits()`.
    habits: {
        pattern: /^(\* |)= (\S*)$/,
        suggest(query, sources) {
            const needle = query.toLowerCase();
            const rank = name => (name.toLowerCase().startsWith(needle) ? 0 : name.toLowerCase().includes(needle) ? 1 : 2);
            const names = sources.habits?.() ?? [];
            // A complete name needs no completing, so Enter still ends the block.
            if (names.includes(query)) return [];
            return names.filter(name => !/\s/.test(name) && rank(name) < 2)
                .sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)).map(name => ({ name, label: name, glyph: GLYPHS['='] }));
        },
        accept(text, start, caret, habit) {
            const entry = `= ${habit.name} `;
            return { text: text.slice(0, start) + entry + text.slice(caret), caret: start + entry.length };
        },
    },
};

// `/pomo ` and `/med ` keep the popup while their minutes and intention are typed; Enter starts the timer either way.
const TIMER_ARGS = /(^| )\/(pomo|med)(?= )[^\n]*$/;

export function detectTrigger(before) {
    const lineStart = before.lastIndexOf('\n') + 1;
    const line = before.slice(lineStart);
    const timer = TIMER_ARGS.exec(line);
    if (timer) return { mode: 'actions', start: lineStart + timer.index + timer[1].length, query: timer[2] };
    for (const [mode, { pattern }] of Object.entries(MODES)) {
        const match = pattern.exec(line);
        if (match && (mode !== 'habits' || lineStart === 0)) return { mode, start: lineStart + match.index + match[1].length, query: match[2] };
    }
    return null;
}

// `sources` supplies what a mode searches: `pages(query)` returns [{ title }] for page search.
export function suggest(mode, query, sources = {}) {
    return MODES[mode].suggest(query, sources);
}

// The change a just-typed character makes to the text around it, or null. Typing `[[` adds the `]]` after the caret,
// and typing the `]` of an auto-closed `]]` moves over it instead of doubling it. `data` is the typed text (an input event's).
export function bracketEdit(text, caret, data) {
    if (data === '[' && text.slice(caret - 2, caret) === '[[' && text[caret - 3] !== '[' && text.slice(caret, caret + 2) !== ']]') {
        return { text: `${text.slice(0, caret)}]]${text.slice(caret)}`, caret };
    }
    const line = text.slice(text.lastIndexOf('\n', caret - 1) + 1, caret);
    if (data === ']' && text[caret] === ']' && /\[\[[^\]\n]*\]{1,2}$/.test(line)) {
        return { text: text.slice(0, caret) + text.slice(caret + 1), caret };
    }
    return null;
}

export function accept(text, trigger, caret, item) {
    return MODES[trigger.mode].accept(text, trigger.start, caret, item);
}

// Keys the popup takes over while it is open. Shift is left to the editor, so Shift-Tab still outdents.
export function completionKey(event) {
    if (event.isComposing || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return null;
    return { ArrowDown: 'next', ArrowUp: 'prev', Enter: 'accept', Tab: 'accept', Escape: 'close' }[event.key] ?? null;
}

export function moveSelection(index, count, delta) {
    return (index + delta + count) % count;
}

const POPUP_WIDTH = 224;
const POPUP_ROW = 32;
const POPUP_ROWS = 6;
const POPUP_PADDING = 8;
// The glyph box of the caret sits lower than the top of its line; this keeps a popup above the caret off the text.
const POPUP_GAP = 4;

// A style for a popup positioned inside a box with the textarea's size. The caret is relative to the textarea; `room` and `above`
// are the free pixels below and above the caret line on screen. The popup goes above only when that is the roomier side.
export function placePopup({ caret, boxWidth, boxHeight, room, above, count }) {
    const width = Math.min(POPUP_WIDTH, boxWidth);
    const left = Math.max(0, Math.min(caret.left, boxWidth - width));
    const height = Math.min(count, POPUP_ROWS) * POPUP_ROW + POPUP_PADDING;
    if (room >= height || room >= above) return { left, top: caret.top + caret.height, width };
    return { left, bottom: boxHeight - caret.top + POPUP_GAP, width };
}

// Space the navigation and the symbol toolbar take from the bottom of the visible area: nothing when the navigation is a sidebar.
function navReserve() {
    const nav = document.querySelector('.app-nav');
    const toolbar = document.querySelector('[data-phone-toolbar]');
    const navHeight = nav && nav.offsetWidth === document.documentElement.clientWidth ? nav.offsetHeight : 0;
    return navHeight + (toolbar && !toolbar.hidden ? toolbar.offsetHeight : 0);
}

export function caretPlacement(textarea, caret, count) {
    const at = getCaretCoordinates(textarea, caret);
    const box = textarea.getBoundingClientRect();
    const view = window.visualViewport ?? { offsetTop: 0, height: window.innerHeight };
    const room = view.offsetTop + view.height - navReserve() - (box.top + at.top + at.height);
    const above = box.top + at.top - view.offsetTop;
    const place = placePopup({ caret: at, boxWidth: textarea.clientWidth, boxHeight: textarea.offsetHeight, room, above, count });
    return Object.fromEntries(Object.entries(place).map(([side, pixels]) => [side, `${pixels}px`]));
}
