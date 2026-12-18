import { parse, findLinks, CODE_SPAN } from './signifiers.js';
import { tasksHref } from './route.js';

// `@context` and `+project`: a sigil at the start of the text or after whitespace, then a name. `@3d` and `@2w` are
// dates (SPEC §8.2) and `+3d`, `+2w`, `+2` or `+3m` are counts or offsets, not projects.
const NAME = String.raw`[\p{L}\p{N}_]+(?:-[\p{L}\p{N}_]+)*`;
const MARKER = String.raw`(@(?!\d+[dw](?![\p{L}\p{N}_]))|\+(?!\d+\p{L}?(?![\p{L}\p{N}_])))${NAME}`;
const AFTER_SPACE = String.raw`(?<![^\s])`;

// The text the markers are read from: no signifier, and no code spans or link text, which render without markers.
function markerText(text) {
    const { rest } = parse(text);
    const chars = rest.replace(CODE_SPAN, span => '\0'.repeat(span.length)).split('');
    for (const { start, end } of findLinks(rest)) chars.fill('\0', start, end);
    return chars.join('');
}

// The markers in a block's text, in the order they are written.
export function markersOf(text) {
    return [...markerText(text).matchAll(new RegExp(AFTER_SPACE + MARKER, 'gu'))].map(([marker]) => marker);
}

const same = (a, b) => a.toLowerCase() === b.toLowerCase();

// `tasks` are { block, page } as openTasks gives them. The block `keep` stays while it is being edited.
export function filterTasks(tasks, marker, keep = null) {
    if (marker === null) return tasks;
    return tasks.filter(({ block }) => block.id === keep || markersOf(block.data.text).some(found => same(found, marker)));
}

// Every marker in use among the tasks, once each, in order of first use.
export function taskMarkers(tasks) {
    const listed = [];
    for (const { block } of tasks) {
        for (const marker of markersOf(block.data.text)) {
            if (!listed.some(known => same(known, marker))) listed.push(marker);
        }
    }
    return listed;
}

const HTML_TAG = /(<[^>]*>)/;
const OPENING_TAG = /^<[a-z][^>]*[^/>]>$/i;
const NO_LINKS_INSIDE = /^<(\/?)(a|code|pre)[\s>]/i;

// Turns the markers in rendered, sanitised inline HTML into links to the Tasks screen filtered by them. Text inside a
// link or code is left alone, and so is text that follows a closing tag directly.
export function linkMarkers(html) {
    const parts = html.split(HTML_TAG);
    const found = new RegExp(AFTER_SPACE + MARKER, 'gu');
    let inside = 0;
    return parts.map((part, index) => {
        if (index % 2 === 1) {
            const tag = NO_LINKS_INSIDE.exec(part);
            if (tag) inside += tag[1] ? -1 : 1;
            return part;
        }
        if (inside > 0) return part;
        const opensText = index === 0 || OPENING_TAG.test(parts[index - 1]);
        return part.replace(found, (marker, _sigil, at) => {
            if (at === 0 && !opensText) return marker;
            return `<a class="marker" href="${tasksHref(marker)}">${marker}</a>`;
        });
    }).join('');
}
