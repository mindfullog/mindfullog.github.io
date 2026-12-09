import { test } from 'node:test';
import assert from 'node:assert/strict';
import { format, parse, compare, createClock } from '../src/hlc.js';

test('format pads wallMs to 13 digits and counter to 4', () => {
    assert.equal(format({ wallMs: 5, counter: 7, deviceId: 'dev1' }), '0000000000005-0007-dev1');
});

test('parse returns the parts, including a deviceId that contains dashes', () => {
    assert.deepEqual(parse('0000001700000-0012-dev-1'), { wallMs: 1700000, counter: 12, deviceId: 'dev-1' });
});

test('compare orders by wallMs, then counter, then deviceId; string order agrees', () => {
    const ordered = [
        format({ wallMs: 9, counter: 9999, deviceId: 'z' }),
        format({ wallMs: 10, counter: 0, deviceId: 'a' }),
        format({ wallMs: 10, counter: 1, deviceId: 'a' }),
        format({ wallMs: 10, counter: 1, deviceId: 'b' }),
        format({ wallMs: 1000000000000, counter: 0, deviceId: 'a' }),
    ];
    for (let i = 0; i < ordered.length - 1; i++) {
        assert.equal(compare(ordered[i], ordered[i + 1]), -1);
        assert.equal(compare(ordered[i + 1], ordered[i]), 1);
        assert.ok(ordered[i] < ordered[i + 1]);
    }
    assert.equal(compare(ordered[2], ordered[2]), 0);
});

function fakeNow(start) {
    let t = start;
    const now = () => t;
    now.set = (v) => { t = v; };
    return now;
}

test('tick uses the wall clock with counter 0 when time advances', () => {
    const now = fakeNow(1000);
    const clock = createClock('dev1', now);
    assert.equal(clock.tick(), '0000000001000-0000-dev1');
    now.set(2000);
    assert.equal(clock.tick(), '0000000002000-0000-dev1');
});

test('tick increments the counter when the wall clock stalls', () => {
    const clock = createClock('dev1', fakeNow(1000));
    assert.equal(clock.tick(), '0000000001000-0000-dev1');
    assert.equal(clock.tick(), '0000000001000-0001-dev1');
    assert.equal(clock.tick(), '0000000001000-0002-dev1');
});

test('tick stays monotonic when the wall clock goes backwards', () => {
    const now = fakeNow(5000);
    const clock = createClock('dev1', now);
    const a = clock.tick();
    now.set(3000);
    const b = clock.tick();
    assert.equal(b, '0000000005000-0001-dev1');
    assert.ok(compare(a, b) < 0);
    now.set(5001);
    assert.equal(clock.tick(), '0000000005001-0000-dev1');
});

test('counter overflow past 9999 moves the wall time on instead of widening the counter', () => {
    const clock = createClock('dev1', fakeNow(1000));
    let last;
    for (let i = 0; i <= 9999; i++) last = clock.tick();
    assert.equal(last, '0000000001000-9999-dev1');
    const next = clock.tick();
    assert.equal(next, '0000000001001-0000-dev1');
    assert.ok(compare(last, next) < 0);
});

test('receive from a remote ahead of the local clock adopts its wall time and bumps the counter', () => {
    const clock = createClock('dev1', fakeNow(1000));
    clock.tick();
    const r = clock.receive('0000000009000-0003-dev2');
    assert.equal(r, '0000000009000-0004-dev1');
    assert.equal(clock.tick(), '0000000009000-0005-dev1');
});

test('receive from a remote behind the local clock keeps local order', () => {
    const now = fakeNow(5000);
    const clock = createClock('dev1', now);
    clock.tick();
    clock.tick();
    const r = clock.receive('0000000001000-0009-dev2');
    assert.equal(r, '0000000005000-0002-dev1');
});

test('receive with equal wall time takes the larger counter plus one', () => {
    const clock = createClock('dev1', fakeNow(5000));
    clock.tick();
    assert.equal(clock.receive('0000000005000-0007-dev2'), '0000000005000-0008-dev1');
});

test('receive when the wall clock has moved past both resets the counter', () => {
    const now = fakeNow(5000);
    const clock = createClock('dev1', now);
    clock.tick();
    now.set(8000);
    assert.equal(clock.receive('0000000006000-0003-dev2'), '0000000008000-0000-dev1');
});

test('receive overflow moves the wall time on', () => {
    const clock = createClock('dev1', fakeNow(1000));
    assert.equal(clock.receive('0000000001000-9999-dev2'), '0000000001001-0000-dev1');
});
