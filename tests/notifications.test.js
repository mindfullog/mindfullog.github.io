import { test } from 'node:test';
import assert from 'node:assert/strict';
import { notifySettings, canNotify, phaseEndNotice, dueSummary } from '../src/notifications.js';

const CREATED = new Date(2026, 11, 10, 8, 0).toISOString();
const PAGE = { id: 'page:2026-12-10', type: 'page', deleted: false, data: { title: '2026-12-10', kind: 'journal', createdAt: CREATED } };
let order = 0;
const block = (id, text, extra = {}) => ({ id, type: 'block', deleted: false, ...extra, data: { pageId: PAGE.id, parentId: null, order: String(++order).padStart(4, '0'), text, createdAt: CREATED } });
const at = (hours, minutes) => new Date(2026, 11, 10, hours, minutes);
const MIN = 60_000;

test('dueSummary is null when nothing is due', () => {
    assert.equal(dueSummary([PAGE, block('a', '. someday'), block('b', 'o 15:00 later')], at(13, 0)), null);
    assert.equal(dueSummary([], at(13, 0)), null);
});

test('dueSummary counts open tasks dated today and lists their titles', () => {
    const records = [PAGE, block('a', '. 2026-12-10 buy milk'), block('b', 'x 2026-12-10 done'), block('c', '. 2026-12-09 overdue'), block('d', '. 2026-12-11 tomorrow')];
    const summary = dueSummary(records, at(13, 0));
    assert.equal(summary.title, '1 task due today');
    assert.match(summary.body, /buy milk/);
    assert.doesNotMatch(summary.body, /done|overdue|tomorrow/);
});

test('dueSummary names the first three tasks and counts the rest', () => {
    const records = [PAGE, ...['one', 'two', 'three', 'four', 'five'].map(name => block(name, `. 2026-12-10 ${name}`))];
    const summary = dueSummary(records, at(13, 0));
    assert.equal(summary.title, '5 tasks due today');
    assert.equal(summary.body, 'one, two, three and 2 more');
});

test('dueSummary lists timed events in the next hour', () => {
    const records = [PAGE, block('a', 'o 13:30 standup'), block('b', 'o 14:30 later'), block('c', 'o 12:30 past'), block('d', 'o 2026-12-10 party')];
    const summary = dueSummary(records, at(13, 0));
    assert.equal(summary.title, '1 event in the next hour');
    assert.match(summary.body, /13:30 standup/);
    assert.doesNotMatch(summary.body, /later|past|party/);
});

test('dueSummary joins tasks and events', () => {
    const summary = dueSummary([PAGE, block('a', '. 2026-12-10 buy milk'), block('b', 'o 13:30 standup')], at(13, 0));
    assert.equal(summary.title, '1 task due today, 1 event in the next hour');
    assert.equal(summary.body, 'buy milk\n13:30 standup');
});

test('dueSummary sees recurring events and events just after midnight', () => {
    assert.match(dueSummary([PAGE, block('a', 'o every day 23:30 wind down')], at(22, 45)).body, /23:30 wind down/);
    assert.match(dueSummary([PAGE, block('b', 'o every day 00:20 early')], at(23, 40)).body, /00:20 early/);
});

test('dueSummary ignores deleted blocks', () => {
    assert.equal(dueSummary([PAGE, block('a', '. 2026-12-10 gone', { deleted: true })], at(13, 0)), null);
});

test('notifySettings defaults to off with a 10 minute lead', () => {
    assert.deepEqual(notifySettings(undefined), { enabled: false, lead: 10 });
    assert.deepEqual(notifySettings({ enabled: true, lead: 0 }), { enabled: true, lead: 0 });
    assert.deepEqual(notifySettings({ enabled: true, lead: -3 }), { enabled: true, lead: 10 });
    assert.deepEqual(notifySettings({ enabled: 'yes', lead: 'x' }), { enabled: false, lead: 10 });
});

test('canNotify needs the setting on and permission granted', () => {
    assert.equal(canNotify({ enabled: true }, 'granted'), true);
    assert.equal(canNotify({ enabled: false }, 'granted'), false);
    assert.equal(canNotify({ enabled: true }, 'denied'), false);
    assert.equal(canNotify({ enabled: true }, 'default'), false);
    assert.equal(canNotify({ enabled: true }, undefined), false);
});

test('phaseEndNotice names the phase that ended', () => {
    const timer = (kind, phase) => ({ kind, phase, startedAt: 5, durationMs: 1, pausedMs: 0, cycle: 1 });
    assert.equal(phaseEndNotice(timer('pomodoro', 'focus')).title, 'Focus finished');
    assert.equal(phaseEndNotice(timer('pomodoro', 'break')).title, 'Break over');
    assert.equal(phaseEndNotice(timer('pomodoro', 'long')).title, 'Long break over');
    assert.equal(phaseEndNotice(timer('meditation', 'meditation')).title, 'Meditation complete');
});

test('phaseEndNotice tag is unique per phase of a block', () => {
    const a = phaseEndNotice({ kind: 'pomodoro', phase: 'focus', startedAt: 5 }, 'b1').tag;
    const b = phaseEndNotice({ kind: 'pomodoro', phase: 'break', startedAt: 9 }, 'b1').tag;
    assert.notEqual(a, b);
    assert.equal(a, phaseEndNotice({ kind: 'pomodoro', phase: 'focus', startedAt: 5 }, 'b1').tag);
});
