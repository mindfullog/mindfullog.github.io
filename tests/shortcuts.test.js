import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve, children, isRoot, tooltipFor, SEQUENCES } from '../src/shortcuts.js';

test('a root key alone is pending and lists its children', () => {
    assert.equal(resolve(['g']).type, 'pending');
    assert.deepEqual(children(['g']).map(child => child.key), ['j', 'd', 't', 'p', 'c', 'f', 'h', 's']);
    assert.equal(children(['g'])[0].label, 'Journal');
});

test('a leaf at depth 1 completes with its hash', () => {
    assert.deepEqual(resolve(['g', 't']), { type: 'complete', hash: '#/tasks', action: undefined });
    assert.equal(resolve(['g', 'j']).hash, '#/');
    assert.equal(resolve(['g', 'f']).hash, '#/future');
});

test('Today is an action, not a plain hash', () => {
    assert.deepEqual(resolve(['g', 'd']), { type: 'complete', hash: undefined, action: 'go-today' });
});

test('every go leaf resolves', () => {
    const expected = { j: '#/', t: '#/tasks', p: '#/pages', c: '#/calendar', f: '#/future', h: '#/habits', s: '#/settings' };
    for (const [key, hash] of Object.entries(expected)) assert.equal(resolve(['g', key]).hash, hash);
});

test('an unknown key cancels, at the root or below it', () => {
    assert.deepEqual(resolve(['x']), { type: 'cancel' });
    assert.deepEqual(resolve(['g', 'z']), { type: 'cancel' });
    assert.deepEqual(resolve([]), { type: 'cancel' });
});

test('going deeper than a leaf cancels', () => {
    assert.deepEqual(resolve(['g', 't', 'x']), { type: 'cancel' });
});

test('only registered roots start a sequence', () => {
    assert.equal(isRoot('g'), true);
    assert.equal(isRoot('j'), false);
    assert.equal(isRoot('?'), false);
});

test('tooltipFor names the shortcut for a hash', () => {
    assert.equal(tooltipFor('Calendar', '#/calendar'), 'Calendar (g c)');
    assert.equal(tooltipFor('Journal', '#/'), 'Journal (g j)');
    assert.equal(tooltipFor('Nope', '#/nope'), 'Nope');
});

test('the registry exposes the groups later tickets read', () => {
    assert.ok(SEQUENCES.g.label);
});

test('n is a root listing the new-entry keys', () => {
    assert.equal(isRoot('n'), true);
    assert.equal(resolve(['n']).type, 'pending');
    assert.deepEqual(children(['n']).map(child => child.key), ['t', 'p', 'e', 'n', 'i', 'h', 's']);
});

test('each n key completes with the signifier text to prefill', () => {
    const expected = { t: '. ', p: '* . ', e: 'o ', n: '- ', i: '! ', h: '= ', s: '< ' };
    for (const [key, text] of Object.entries(expected)) {
        assert.deepEqual(resolve(['n', key]), { type: 'complete', hash: undefined, action: 'new-entry', text });
    }
});

test('an unknown key under n cancels', () => {
    assert.deepEqual(resolve(['n', 'z']), { type: 'cancel' });
    assert.deepEqual(resolve(['n', 't', 'x']), { type: 'cancel' });
});
