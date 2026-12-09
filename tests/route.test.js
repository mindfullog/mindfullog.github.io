import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, journalHref, pageHref } from '../src/route.js';

test('an empty hash or "#/" is the Journal', () => {
    assert.deepEqual(parseRoute(''), { screen: 'journal', day: null });
    assert.deepEqual(parseRoute('#'), { screen: 'journal', day: null });
    assert.deepEqual(parseRoute('#/'), { screen: 'journal', day: null });
});

test('"#/tasks" is the Tasks screen', () => {
    assert.deepEqual(parseRoute('#/tasks'), { screen: 'tasks', day: null });
});

test('"#/journal/YYYY-MM-DD" is the Journal at that day', () => {
    assert.deepEqual(parseRoute('#/journal/2026-06-14'), { screen: 'journal', day: '2026-06-14' });
});

test('anything else falls back to the Journal', () => {
    for (const hash of ['#/nope', '#/journal/', '#/journal/yesterday', '#/journal/2026-06-14/x', '#/tasks/x', '#tasks']) {
        assert.deepEqual(parseRoute(hash), { screen: 'journal', day: null }, hash);
    }
});

test('"#/page/<title>" is the Page screen, with the title decoded', () => {
    assert.deepEqual(parseRoute('#/page/reading/books'), { screen: 'page', day: null, title: 'reading/books' });
    assert.deepEqual(parseRoute('#/page/big%20idea'), { screen: 'page', day: null, title: 'big idea' });
    assert.deepEqual(parseRoute('#/page/a%2Fb'), { screen: 'page', day: null, title: 'a/b' });
});

test('a page route with no title or a broken escape falls back to the Journal', () => {
    for (const hash of ['#/page/', '#/page', '#/page/%20', '#/page/%E0%A4%A']) {
        assert.deepEqual(parseRoute(hash), { screen: 'journal', day: null }, hash);
    }
});

test('pageHref keeps "/" readable, escapes the rest and parseRoute reads any title back', () => {
    assert.equal(pageHref('reading/books'), '#/page/reading/books');
    assert.equal(pageHref('big idea'), '#/page/big%20idea');
    for (const title of ['reading/books', 'big idea', 'a (b) *c* 50% #d?', 'café/日本']) {
        assert.deepEqual(parseRoute(pageHref(title)), { screen: 'page', day: null, title }, title);
    }
    assert.doesNotMatch(pageHref("it's (a) *b*!"), /[()*'!]/);
});

test('journalHref points at a day and parseRoute reads it back', () => {
    assert.equal(journalHref('2026-06-14'), '#/journal/2026-06-14');
    assert.deepEqual(parseRoute(journalHref('2026-06-14')), { screen: 'journal', day: '2026-06-14' });
});
