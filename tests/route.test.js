import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, journalHref, tasksHref, pageHref, titleHref, blockHref } from '../src/route.js';

test('an empty hash or "#/" is the Journal', () => {
    assert.deepEqual(parseRoute(''), { screen: 'journal', day: null });
    assert.deepEqual(parseRoute('#'), { screen: 'journal', day: null });
    assert.deepEqual(parseRoute('#/'), { screen: 'journal', day: null });
});

test('"#/tasks" is the Tasks screen', () => {
    assert.deepEqual(parseRoute('#/tasks'), { screen: 'tasks', day: null });
});

test('"#/pages" is the Pages screen', () => {
    assert.deepEqual(parseRoute('#/pages'), { screen: 'pages', day: null });
});

test('"#/calendar" is the Calendar screen', () => {
    assert.deepEqual(parseRoute('#/calendar'), { screen: 'calendar', day: null });
});

test('"#/habits" is the Habits screen', () => {
    assert.deepEqual(parseRoute('#/habits'), { screen: 'habits', day: null });
});

test('"#/journal/YYYY-MM-DD" is the Journal at that day', () => {
    assert.deepEqual(parseRoute('#/journal/2026-06-14'), { screen: 'journal', day: '2026-06-14' });
});

test('"#/journal/YYYY-MM-DD" after today is a page, since the Journal feed has no future days', () => {
    assert.deepEqual(parseRoute('#/journal/2999-01-01'), { screen: 'page', day: null, title: '2999-01-01' });
});

test('anything else falls back to the Journal', () => {
    for (const hash of ['#/nope', '#/journal/', '#/journal/yesterday', '#/journal/2026-06-14/x', '#/tasks/x', '#tasks']) {
        assert.deepEqual(parseRoute(hash), { screen: 'journal', day: null }, hash);
    }
});

test('"#/tasks/<marker>" is the Tasks screen filtered by that marker', () => {
    assert.deepEqual(parseRoute('#/tasks/%40home'), { screen: 'tasks', day: null, marker: '@home' });
    assert.deepEqual(parseRoute('#/tasks/%2Bbig-job'), { screen: 'tasks', day: null, marker: '+big-job' });
    assert.deepEqual(parseRoute('#/tasks/@home'), { screen: 'tasks', day: null, marker: '@home' });
});

test('tasksHref points at a filter and parseRoute reads it back', () => {
    assert.equal(tasksHref('+big-job'), '#/tasks/%2Bbig-job');
    for (const marker of ['@home', '+big-job', '@café']) {
        assert.equal(parseRoute(tasksHref(marker)).marker, marker);
    }
});

test('a Tasks filter that is not a marker falls back to the Journal', () => {
    for (const hash of ['#/tasks/', '#/tasks/home', '#/tasks/%40', '#/tasks/%40a%20b', '#/tasks/%40home/x','#/tasks/%E0%A4%A']) {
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

test('"#/future" opens the Future Log page of this year, "#/future/YYYY" of that year', () => {
    assert.deepEqual(parseRoute('#/future'), { screen: 'page', day: null, title: `future/${new Date().getFullYear()}` });
    assert.deepEqual(parseRoute('#/future/2027'), { screen: 'page', day: null, title: 'future/2027' });
    assert.equal(titleHref('future/2027'), '#/future/2027');
});

test('"#/devices" is the Devices screen', () => {
    assert.deepEqual(parseRoute('#/devices'), { screen: 'devices', day: null });
});

test('"#/help" is Help at the top', () => {
    assert.deepEqual(parseRoute('#/help'), { screen: 'help', day: null, section: null });
});

test('"#/help/<section>" is Help at that section', () => {
    assert.deepEqual(parseRoute('#/help/timers'), { screen: 'help', day: null, section: 'timers' });
    assert.deepEqual(parseRoute('#/help/getting-started'), { screen: 'help', day: null, section: 'getting-started' });
});

test('an unknown Help section opens Help at the top', () => {
    assert.deepEqual(parseRoute('#/help/nope'), { screen: 'help', day: null, section: null });
    assert.deepEqual(parseRoute('#/help/timers/x'), { screen: 'journal', day: null });
});

test('"?block=<id>" on a past journal day opens the Journal at that day with the block', () => {
    assert.deepEqual(parseRoute('#/journal/2026-06-14?block=01ABC'), { screen: 'journal', day: '2026-06-14', block: '01ABC' });
});

test('"?block=<id>" on a named page, a future log and a future day opens that page with the block', () => {
    assert.deepEqual(parseRoute('#/page/Reading%20list?block=01ABC'), { screen: 'page', day: null, title: 'Reading list', block: '01ABC' });
    assert.deepEqual(parseRoute('#/future/2027?block=01ABC'), { screen: 'page', day: null, title: 'future/2027', block: '01ABC' });
    assert.deepEqual(parseRoute('#/journal/2999-01-01?block=01ABC'), { screen: 'page', day: null, title: '2999-01-01', block: '01ABC' });
});

test('an empty or missing block id leaves the route without one', () => {
    assert.deepEqual(parseRoute('#/page/x?block='), { screen: 'page', day: null, title: 'x' });
    assert.deepEqual(parseRoute('#/journal/2026-06-14?other=1'), { screen: 'journal', day: '2026-06-14' });
});

test('blockHref is the href of the page the block is on plus its id', () => {
    assert.equal(blockHref('2026-06-14', '01ABC'), '#/journal/2026-06-14?block=01ABC');
    assert.equal(blockHref('Reading list', '01ABC'), '#/page/Reading%20list?block=01ABC');
    assert.equal(blockHref('future/2027', '01ABC'), '#/future/2027?block=01ABC');
    assert.deepEqual(parseRoute(blockHref('Reading list', '01ABC')), { screen: 'page', day: null, title: 'Reading list', block: '01ABC' });
});
