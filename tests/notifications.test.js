import { test } from 'node:test';
import assert from 'node:assert/strict';
import { notifySettings, canNotify, phaseEndNotice } from '../src/notifications.js';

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
