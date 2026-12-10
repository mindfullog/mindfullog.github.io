import { descendantIds } from './outline.js';
import { pageId } from './records.js';
import { titleHref } from './route.js';
import { readRecurrence } from './recurrence.js';

const SIGNIFIERS = '-.x><~o!=';

// What a block shows in its bullet position when it has no focus. A cancelled block keeps the task bullet and is struck through by its style.
export const GLYPHS = { '-': '–', '.': '•', x: '×', '>': '›', '<': '‹', '~': '•', o: '○', '!': '!', '=': '=' };
export const PRIORITY_GLYPH = '★';

// The first line of a block is `[ '* ' ] [ sig ' ' ] rest`; a signifier counts only as the first character, followed by a space.
// With no signifier the block is a note, the same as a leading `- `, which is how a note can start with `o well`.
export function parse(text) {
    let rest = text;
    let priority = false;
    if (rest.startsWith('* ')) {
        priority = true;
        rest = rest.slice(2);
    }
    if (rest[1] === ' ' && SIGNIFIERS.includes(rest[0])) {
        return { signifier: rest[0], priority, rest: rest.slice(2) };
    }
    return { signifier: '-', priority, rest };
}

// Rewrites the signifier and keeps the priority and the rest. A note is written bare unless its text would then read as something else.
export function withSignifier(text, signifier) {
    const { priority, rest } = parse(text);
    const prefix = priority ? '* ' : '';
    if (signifier !== '-') return `${prefix}${signifier} ${rest}`;
    const bare = parse(`${prefix}${rest}`);
    return bare.priority === priority && bare.signifier === '-' && bare.rest === rest ? `${prefix}${rest}` : `${prefix}- ${rest}`;
}

// Writes `date` at the start of the rest, after any `every …`, where a block's date phrase is read.
export function withDate(text, date) {
    const parsed = parse(text);
    const rest = parsed.rest.slice(readRecurrence(parsed.rest)?.end ?? 0);
    const prefix = text.slice(0, text.length - rest.length);
    const gap = prefix === '' || /\s$/.test(prefix) ? '' : ' ';
    return `${prefix}${gap}${date}${rest.trimStart() ? ` ${rest.trimStart()}` : ' '}`;
}

// Adds or removes the leading star and leaves everything else as it is.
export function togglePriority(text) {
    return parse(text).priority ? text.slice(2) : `* ${text}`;
}

// Open and done tasks swap places; every other kind of block has nothing to toggle and gives null.
export function toggleTask(text) {
    const { signifier } = parse(text);
    if (signifier === '.') return withSignifier(text, 'x');
    if (signifier === 'x') return withSignifier(text, '.');
    return null;
}

// Ids of the open tasks (`.`) anywhere below block `id`, in outline order. `blocks` are records with the text in `data`.
export function openSubtasks(blocks, id) {
    const text = new Map(blocks.map(block => [block.id, block.data.text]));
    return descendantIds(blocks, id).filter(below => parse(text.get(below)).signifier === '.');
}

// Whether rewriting a block from `before` to `after` changes its signifier, which is what `stateAt` records.
export function changesSignifier(before, after) {
    return parse(before).signifier !== parse(after).signifier;
}

// Whether the rewrite leaves a block done that was not done before.
export function completes(before, after) {
    return parse(after).signifier === 'x' && parse(before).signifier !== 'x';
}

// A block with a signifier and nothing else, such as `. ` or `* . `: Enter on it ends a run of tasks.
export function holdsOnlySignifier(text) {
    const { signifier, rest } = parse(text);
    return signifier !== '-' && rest === '';
}

export const CODE_SPAN = /`[^`\n]*`/g;
// [[page]], #tag and #[[title with spaces]]. A # starts a link only at the line start or after whitespace.
const LINK = /\[\[([^[\]\n]+)\]\]|(?<!\S)#(?:\[\[([^[\]\n]+)\]\]|(\p{L}[\p{L}\p{N}_-]*(?:\/[\p{L}\p{N}_-]+)*|\p{N}[\p{L}\p{N}_-]*))/gu;

// The page links in a block's text, in order, as { title, start, end }. Code spans hold no links.
export function findLinks(text) {
    const masked = text.replace(CODE_SPAN, span => '\0'.repeat(span.length));
    return [...masked.matchAll(LINK)]
        .map(match => ({ title: (match[1] ?? match[2] ?? match[3]).trim(), start: match.index, end: match.index + match[0].length }))
        .filter(link => link.title !== '');
}

// Each page the text links to once, with the title as first written.
export function linkedTitles(text) {
    const seen = new Map();
    for (const { title } of findLinks(text)) if (!seen.has(pageId(title))) seen.set(pageId(title), title);
    return [...seen.values()];
}

// The text with each link written as a markdown link to the page, so that it renders as an anchor.
export function linkMarkdown(text) {
    let out = '';
    let at = 0;
    for (const { title, start, end } of findLinks(text)) {
        out += `${text.slice(at, start)}[${text.slice(start, end).replace(/[\\`*_[\]<>~&|]/g, '\\$&')}](${titleHref(title)})`;
        at = end;
    }
    return out + text.slice(at);
}

// What a block shows in its bullet position: the glyph of its signifier, with a star in front for a priority.
export function glyphOf(text) {
    const { signifier, priority } = parse(text);
    return `${priority ? PRIORITY_GLYPH : ''}${GLYPHS[signifier]}`;
}
