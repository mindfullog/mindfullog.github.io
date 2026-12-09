import { Marked } from '../vendor/marked.esm.js';
import DOMPurify from '../vendor/purify.esm.js';
import { linkMarkdown } from './signifiers.js';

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

export function renderMarkdown(text) {
    if (!DOMPurify.isSupported) return text.replace(/[&<>"']/g, char => ESCAPES[char]);
    return DOMPurify.sanitize(markdownToHtml(text), { ALLOW_DATA_ATTR: false });
}
