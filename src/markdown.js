import { Marked } from '../vendor/marked.esm.js';
import DOMPurify from '../vendor/purify.esm.js';
import { linkMarkdown, parse } from './signifiers.js';
import { linkMarkers } from './markers.js';
import { effectiveDate, rangePhrase, displayDate } from './dates.js';
import { parseEntry, formatValues } from './habits.js';
import { pageId } from './records.js';

const marked = new Marked({ breaks: true, gfm: true });

// Inline only: a block is one outline line, so a line that starts like a list item or heading must stay plain text.
export function markdownToHtml(text) {
    return marked.parseInline(linkMarkdown(text));
}

// Alpine would run x-*, @* and :* attributes on injected markup (SPEC §4.2), so they are dropped on top of the defaults.
const ALPINE_ATTRIBUTE = /^(x-|@|:)/;

if (DOMPurify.isSupported) {
    DOMPurify.addHook('uponSanitizeAttribute', (node, data) => {
        if (ALPINE_ATTRIBUTE.test(data.attrName)) data.keepAttr = false;
    });
    DOMPurify.addHook('afterSanitizeAttributes', node => {
        // A link to a page of the app opens in the same tab.
        if (node.tagName === 'A' && node.hasAttribute('href') && !node.getAttribute('href').startsWith('#')) {
            node.setAttribute('target', '_blank');
            node.setAttribute('rel', 'noopener noreferrer');
        }
    });
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

const escapeHtml = text => text.replace(/[&<>"']/g, char => ESCAPES[char]);

export function renderMarkdown(text) {
    if (!DOMPurify.isSupported) return escapeHtml(text);
    return DOMPurify.sanitize(markdownToHtml(text), { ALLOW_DATA_ATTR: false });
}

// A habit entry: its name, then its values with their units. `habits` maps page ids to definitions; a habit it lacks gets a warning
// and a button to create it. With no `habits` (not loaded, or a screen without them) nothing is checked.
function renderEntry({ habit, values, value }, habits) {
    const definition = habits?.get(pageId(`habits/${habit}`));
    const shown = values === null ? value : formatValues(values, definition?.params ?? []);
    return `<span class="habit-entry" data-testid="habit-entry"><span class="habit-name">${escapeHtml(habit)}</span>${shown ? ` <span class="habit-values">${escapeHtml(shown)}</span>` : ''}</span>`
        + (values === null ? ' <span class="habit-warning" data-testid="habit-invalid">Not a number</span>' : '')
        + (habits && !definition ? ` <span class="habit-warning" data-testid="habit-warning">No habit page</span> <button type="button" class="create-habit" data-testid="create-habit" data-habit="${escapeHtml(habit)}">Create habit</button>` : '');
}

// A block's text as it is shown (`createdAt` is when the block was written, which relative dates count from): the signifier dropped, a date phrase replaced by its chip, markdown rendered and markers
// linked. The markers are linked in sanitised HTML, so that result is sanitised again before it reaches the page.
export function renderBlock(text, createdAt, dateOverride, habits = null) {
    const entry = parseEntry(text);
    if (entry) {
        const html = renderEntry(entry, habits);
        // The data attributes are what the entry's tests and the Create habit button read, so they stay.
        return DOMPurify.isSupported ? DOMPurify.sanitize(html) : html;
    }
    const { rest } = parse(text);
    const date = effectiveDate({ data: { text, createdAt, dateOverride } });
    const body = date ? rest.slice(date.end - (text.length - rest.length)).replace(/^[ \t]+/, '') : rest;
    const chip = date ? `<button type="button" class="date-chip">${escapeHtml(rangePhrase({ ...date, date: displayDate(date.date), endDate: displayDate(date.endDate) }, '–'))}</button>` : '';
    const html = renderMarkdown(body);
    if (!DOMPurify.isSupported) return chip + html;
    return DOMPurify.sanitize(chip + linkMarkers(html), { ALLOW_DATA_ATTR: false });
}
