import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markdownToHtml, renderMarkdown, renderBlock } from '../src/markdown.js';

test('markdownToHtml renders emphasis without a wrapping paragraph for a single line', () => {
    assert.equal(markdownToHtml('**bold** and *soft*'), '<strong>bold</strong> and <em>soft</em>');
    assert.equal(markdownToHtml('plain'), 'plain');
});

test('markdownToHtml keeps single newlines as line breaks', () => {
    assert.equal(markdownToHtml('**bold**\nsecond line'), '<strong>bold</strong><br>second line');
});

test('markdownToHtml never produces block-level markup, so a line that starts like a list or heading stays plain text', () => {
    assert.equal(markdownToHtml('- a'), '- a');
    assert.equal(markdownToHtml('1. a'), '1. a');
    assert.equal(markdownToHtml('# a'), '# a');
    assert.equal(markdownToHtml('> a'), '&gt; a');
    assert.equal(markdownToHtml('- a\n- b'), '- a<br>- b');
    assert.equal(markdownToHtml('one\n\ntwo'), 'one<br><br>two');
});

test('markdownToHtml keeps inline code and emphasis on a line that starts like a list item', () => {
    assert.equal(markdownToHtml('- **a** `b`'), '- <strong>a</strong> <code>b</code>');
});

test('markdownToHtml renders links and escapes angle brackets in code', () => {
    assert.equal(markdownToHtml('[site](https://example.com)'), '<a href="https://example.com">site</a>');
    assert.equal(markdownToHtml('`<b>`'), '<code>&lt;b&gt;</code>');
});

test('markdownToHtml renders page links as anchors to the page route, showing the text as written', () => {
    assert.equal(
        markdownToHtml('Dune [[reading/books]] #idea #[[big idea]]'),
        'Dune <a href="#/page/reading/books">[[reading/books]]</a> <a href="#/page/idea">#idea</a> <a href="#/page/big%20idea">#[[big idea]]</a>',
    );
    assert.equal(markdownToHtml('**[[a_b_c]]**'), '<strong><a href="#/page/a_b_c">[[a_b_c]]</a></strong>');
    assert.equal(markdownToHtml('`[[code]]`'), '<code>[[code]]</code>');
});

test('markdownToHtml sends a link to a journal day to that day, and any other date-like title to its page', () => {
    assert.equal(markdownToHtml('[[2026-06-15]]'), '<a href="#/journal/2026-06-15">[[2026-06-15]]</a>');
    assert.equal(markdownToHtml('#2026-06-15'), '<a href="#/journal/2026-06-15">#2026-06-15</a>');
    assert.equal(markdownToHtml('[[2026-02-30]]'), '<a href="#/page/2026-02-30">[[2026-02-30]]</a>');
});

test('markdownToHtml returns an empty string for empty text', () => {
    assert.equal(markdownToHtml(''), '');
});

test('renderMarkdown returns escaped plain text when the sanitizer is not supported, never raw HTML', () => {
    assert.equal(renderMarkdown('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
    assert.equal(renderMarkdown('a & **b**'), 'a &amp; **b**');
});

test('renderBlock drops the signifier and, without a sanitizer, returns escaped text with no markup added for markers', () => {
    assert.equal(renderBlock('. call @home <b>x</b>'), 'call @home &lt;b&gt;x&lt;/b&gt;');
});

const REF = new Date(2026, 11, 9, 10, 0);

test('renderBlock shows a date after the signifier as a chip, with its time, and does not show the phrase again', () => {
    assert.equal(renderBlock('o fri 14:30 dentist', REF), '<button type="button" class="date-chip">11/12/2026 14:30</button>dentist');
    assert.equal(renderBlock('* . 2027 Mar renew passport', REF), '<button type="button" class="date-chip">03/2027</button>renew passport');
    assert.equal(renderBlock('o 14:30 dentist', REF), '<button type="button" class="date-chip">14:30</button>dentist');
    assert.equal(renderBlock('. tomorrow', REF), '<button type="button" class="date-chip">10/12/2026</button>');
    assert.equal(renderBlock('. fri\nsecond line', REF), '<button type="button" class="date-chip">11/12/2026</button>\nsecond line');
});

test('renderBlock shows text with no date at the date position as it always did', () => {
    assert.equal(renderBlock('fri dentist', REF), 'fri dentist');
    assert.equal(renderBlock('. buy milk fri', REF), 'buy milk fri');
});

test('renderBlock shows the overridden date in the chip, and no chip when the date is removed', () => {
    assert.equal(renderBlock('. march planning', REF, '2027-03-20'), '<button type="button" class="date-chip">20/03/2027</button>planning');
    assert.equal(renderBlock('o fri 14:30 dentist', REF, '2026-12-18'), '<button type="button" class="date-chip">18/12/2026 14:30</button>dentist');
    assert.equal(renderBlock('. march planning', REF, false), 'march planning');
});

test('renderBlock resolves a relative date against the createdAt given instead of the clock', () => {
    const written = new Date(2026, 11, 1, 9, 0).toISOString();
    assert.equal(renderBlock('o fri dentist', written), '<button type="button" class="date-chip">04/12/2026</button>dentist');
});

test('renderBlock sanitises a habit entry, so no script-carrying element or attribute survives', () => {
    for (const habits of [null, new Map()]) {
        const html = renderBlock('= <img src=x onerror=alert(1)>', REF, undefined, habits);
        assert.doesNotMatch(html, /<img|<[^>]*onerror/i);
    }
});

test('renderBlock never puts an invalid dateOverride into the chip', () => {
    assert.equal(renderBlock('. march planning', REF, '<img src=x onerror=alert(1)>'), '<button type="button" class="date-chip">03/2027</button>planning');
});
