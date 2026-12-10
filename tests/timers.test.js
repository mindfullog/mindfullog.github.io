import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCommand, startTimer, remaining, finished, pause, resume, nextPhase, formatRemaining, intentionOf, TIMER_DEFAULTS } from '../src/timers.js';

const MIN = 60_000;

test('parses /pomo and /med with defaults', () => {
    assert.deepEqual(parseCommand('/pomo 1 write spec'), { kind: 'pomodoro', minutes: 1, intention: 'write spec' });
    assert.deepEqual(parseCommand('/pomo'), { kind: 'pomodoro', minutes: null, intention: '' });
    assert.deepEqual(parseCommand('/pomo write spec'), { kind: 'pomodoro', minutes: null, intention: 'write spec' });
    assert.deepEqual(parseCommand('/med 10'), { kind: 'meditation', minutes: 10, intention: '' });
    assert.deepEqual(parseCommand('/med'), { kind: 'meditation', minutes: null, intention: '' });
    assert.deepEqual(parseCommand('  /pomo 0.5 '), { kind: 'pomodoro', minutes: 0.5, intention: '' });
});

test('other text is not a timer command', () => {
    for (const text of ['/pomodoro', 'pomo 1', 'x /pomo 1', '/med1', '/move x', '/pomo 0']) assert.equal(parseCommand(text), null, text);
});

test('remaining counts down from startedAt', () => {
    const timer = startTimer('meditation', 10 * MIN, 1000);
    assert.deepEqual(timer, { kind: 'meditation', startedAt: 1000, durationMs: 10 * MIN, pausedMs: 0, phase: 'meditation', cycle: 1 });
    assert.equal(remaining(timer, 1000), 10 * MIN);
    assert.equal(remaining(timer, 1000 + 3 * MIN), 7 * MIN);
});

test('a pomodoro starts in focus', () => {
    assert.equal(startTimer('pomodoro', MIN, 0).phase, 'focus');
});

test('ends exactly at durationMs and never goes below 0', () => {
    const timer = startTimer('pomodoro', MIN, 0);
    assert.equal(finished(timer, MIN - 1), false);
    assert.equal(finished(timer, MIN), true);
    assert.equal(remaining(timer, 5 * MIN), 0);
});

test('paused time is excluded', () => {
    let timer = startTimer('pomodoro', 10 * MIN, 0);
    timer = pause(timer, 2 * MIN);
    assert.equal(remaining(timer, 2 * MIN), 8 * MIN);
    assert.equal(remaining(timer, 9 * MIN), 8 * MIN);
    assert.equal(finished(timer, 60 * MIN), false);
    timer = resume(timer, 9 * MIN);
    assert.equal(timer.pausedAt, undefined);
    assert.equal(timer.pausedMs, 7 * MIN);
    assert.equal(remaining(timer, 10 * MIN), 7 * MIN);
    timer = resume(pause(timer, 10 * MIN), 11 * MIN);
    assert.equal(remaining(timer, 11 * MIN), 7 * MIN);
});

test('pause and resume are idempotent', () => {
    const timer = startTimer('pomodoro', MIN, 0);
    assert.equal(resume(timer, 5), timer);
    const paused = pause(timer, 10);
    assert.equal(pause(paused, 20), paused);
});

test('pomodoro phases: focus, break, long break after every 4th focus', () => {
    const settings = { ...TIMER_DEFAULTS, focus: 25, break: 5, longBreak: 15 };
    let timer = startTimer('pomodoro', 25 * MIN, 0);
    const seen = [];
    for (let i = 0; i < 9; i++) {
        timer = nextPhase(timer, i, settings);
        seen.push(`${timer.phase}:${timer.cycle}:${timer.durationMs / MIN}`);
    }
    assert.deepEqual(seen, ['break:1:5', 'focus:2:25', 'break:2:5', 'focus:3:25', 'break:3:5', 'focus:4:25', 'long:4:15', 'focus:5:25', 'break:5:5']);
});

test('next phase starts now, or waits paused when auto-start is off', () => {
    const timer = startTimer('pomodoro', MIN, 0);
    const running = nextPhase(timer, 500, TIMER_DEFAULTS);
    assert.equal(running.startedAt, 500);
    assert.equal(running.pausedMs, 0);
    assert.equal(running.pausedAt, undefined);
    const waiting = nextPhase(timer, 500, { ...TIMER_DEFAULTS, autoStart: false });
    assert.equal(waiting.pausedAt, 500);
    assert.equal(remaining(waiting, 10_000), waiting.durationMs);
});

test('formats remaining time as m:ss, rounding seconds up', () => {
    assert.equal(formatRemaining(25 * MIN), '25:00');
    assert.equal(formatRemaining(61_001), '1:02');
    assert.equal(formatRemaining(999), '0:01');
    assert.equal(formatRemaining(0), '0:00');
});

test('intention is the timer block text after the Pomodoro prefix', () => {
    assert.equal(intentionOf('Pomodoro: write spec'), 'write spec');
    assert.equal(intentionOf('Pomodoro'), '');
});
