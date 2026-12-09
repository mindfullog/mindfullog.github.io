import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markdownToHtml } from '../src/markdown.js';

test('markdownToHtml renders emphasis without a wrapping paragraph for a single line', () => {
    assert.equal(markdownToHtml('**bold** and *soft*'), '<strong>bold</strong> and <em>soft</em>');
    assert.equal(markdownToHtml('plain'), 'plain');
});

test('markdownToHtml keeps single newlines as line breaks', () => {
    assert.equal(markdownToHtml('**bold**\nsecond line'), '<strong>bold</strong><br>second line');
});

test('markdownToHtml keeps paragraphs and block syntax as blocks', () => {
    assert.equal(markdownToHtml('one\n\ntwo'), '<p>one</p>\n<p>two</p>');
    assert.equal(markdownToHtml('- a\n- b'), '<ul>\n<li>a</li>\n<li>b</li>\n</ul>');
});

test('markdownToHtml renders links and escapes angle brackets in code', () => {
    assert.equal(markdownToHtml('[site](https://example.com)'), '<a href="https://example.com">site</a>');
    assert.equal(markdownToHtml('`<b>`'), '<code>&lt;b&gt;</code>');
});

test('markdownToHtml returns an empty string for empty text', () => {
    assert.equal(markdownToHtml(''), '');
});
