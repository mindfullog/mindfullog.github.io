import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markersOf, filterTasks, taskMarkers, linkMarkers } from '../src/markers.js';

test('@context and +project count at the start of the text and after a space', () => {
    assert.deepEqual(markersOf('@home'), ['@home']);
    assert.deepEqual(markersOf('. call mum @phone +family'), ['@phone', '+family']);
    assert.deepEqual(markersOf('. fix\n+house tap'), ['+house']);
});

test('a marker glued to a word is not one: emails, sums and URLs', () => {
    assert.deepEqual(markersOf('mail a@b.c'), []);
    assert.deepEqual(markersOf('1+2 and x+y'), []);
    assert.deepEqual(markersOf('see https://x.test/a?b=c+d'), []);
});

test('a lone sigil is not a marker, and trailing punctuation is not part of the name', () => {
    assert.deepEqual(markersOf('a + b @ c'), []);
    assert.deepEqual(markersOf('. call @home, then +big-job.'), ['@home', '+big-job']);
});

test('the signifier is not text: a "+3d" date after it is not a project', () => {
    assert.deepEqual(markersOf('. +3d water plants @home'), ['@home']);
});

const task = (id, text) => ({ block: { id, data: { text } } });
const tasks = [task('a', '. call @home +house'), task('b', '. buy milk @shop'), task('c', '. tidy @Home'), task('d', '. plain')];
const ids = list => list.map(item => item.block.id);

test('filterTasks keeps the tasks with the marker, whatever its case, and all of them with no marker', () => {
    assert.deepEqual(ids(filterTasks(tasks, '@home')), ['a', 'c']);
    assert.deepEqual(ids(filterTasks(tasks, '+house')), ['a']);
    assert.deepEqual(ids(filterTasks(tasks, '@nowhere')), []);
    assert.deepEqual(ids(filterTasks(tasks, null)), ['a', 'b', 'c', 'd']);
});

test('filterTasks keeps the task being edited even when it no longer has the marker', () => {
    assert.deepEqual(ids(filterTasks(tasks, '@home', 'd')), ['a', 'c', 'd']);
});

test('taskMarkers lists each marker once, in order of first use, ignoring case', () => {
    assert.deepEqual(taskMarkers(tasks), ['@home', '+house', '@shop']);
    assert.deepEqual(taskMarkers([]), []);
});

test('linkMarkers turns markers in rendered text into links to the filtered Tasks screen', () => {
    assert.equal(linkMarkers('call @home'), 'call <a class="marker" href="#/tasks/%40home">@home</a>');
    assert.equal(linkMarkers('<em>x</em> +big-job.'), '<em>x</em> <a class="marker" href="#/tasks/%2Bbig-job">+big-job</a>.');
});

test('linkMarkers leaves alone what is not a marker: emails, links, code, attributes, and text glued to a tag', () => {
    for (const html of [
        'mail a@b.c',
        '<a href="https://x.test/ @home">see @home</a>',
        '<code>@home</code>',
        '<pre><code>x @home</code></pre>',
        '<strong>x</strong>@home',
        '<img alt="a @home" src="y">',
    ]) assert.equal(linkMarkers(html), html);
});

test('markersOf skips code spans and the text of [[links]], as linkMarkers does', () => {
    assert.deepEqual(markersOf('. run `a @home` @work'), ['@work']);
    assert.deepEqual(markersOf('see [[trip @home]] and #[[plan +big]] +real'), ['+real']);
});

test('a number after + is a count or an offset, not a project: +2, +3m', () => {
    assert.deepEqual(markersOf('. pay +2 +3m +1y +big-job'), ['+big-job']);
    assert.deepEqual(markersOf('. fix +2fa'), ['+2fa']);
});

test('linkMarkers does not link a number after +', () => {
    assert.equal(linkMarkers('pay +2 and +3m'), 'pay +2 and +3m');
});

test('markersOf keeps UTF-16 link offsets aligned when an emoji precedes a [[link]]', () => {
    assert.deepEqual(markersOf('. 😀 [[trip @home]] @work'), ['@work']);
});
