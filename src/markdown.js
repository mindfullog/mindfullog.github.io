import { Marked } from '../vendor/marked.esm.js';
import DOMPurify from '../vendor/purify.esm.js';

const marked = new Marked({ breaks: true, gfm: true });

const SINGLE_PARAGRAPH = /^<p>((?:(?!<\/?p>)[\s\S])*)<\/p>\n?$/;

// A one-paragraph block is returned without its <p>, so it lays out like plain text in the outline.
export function markdownToHtml(text) {
    const html = marked.parse(text).trim();
    return html.match(SINGLE_PARAGRAPH)?.[1] ?? html;
}

// Alpine would run x-*, @* and :* attributes on injected markup (SPEC §4.2), so they are dropped on top of the defaults.
const ALPINE_ATTRIBUTE = /^(x-|@|:)/;

if (DOMPurify.isSupported) {
    DOMPurify.addHook('uponSanitizeAttribute', (node, data) => {
        if (ALPINE_ATTRIBUTE.test(data.attrName)) data.keepAttr = false;
    });
    DOMPurify.addHook('afterSanitizeAttributes', node => {
        if (node.tagName === 'A' && node.hasAttribute('href')) {
            node.setAttribute('target', '_blank');
            node.setAttribute('rel', 'noopener noreferrer');
        }
    });
}

export function renderMarkdown(text) {
    return DOMPurify.sanitize(markdownToHtml(text), { ALLOW_DATA_ATTR: false });
}
