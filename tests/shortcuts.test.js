import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECTIONS } from '../src/help.js';
import { resolve, children, isRoot, tooltipFor, modLabel, isApplePlatform, formatKeys, helpGroups, SEQUENCES, EDITOR } from '../src/shortcuts.js';

test('a root key alone is pending and lists its children', () => {
    assert.equal(resolve(['g']).type, 'pending');
    assert.deepEqual(children(['g']).map(child => child.key), ['j', 'd', 't', 'p', 'c', 'f', 'h', 's', '?']);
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
    const expected = { j: '#/', t: '#/tasks', p: '#/pages', c: '#/calendar', f: '#/future', h: '#/habits', s: '#/settings', '?': '#/help' };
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
    assert.deepEqual(children(['n']).map(child => child.key), ['t', 'p', 'e', 'n', 'i', 'h', 's', 'f', 'm']);
});

test('each n key completes with the signifier text to prefill', () => {
    const expected = { t: '. ', p: '* . ', e: 'o ', n: '- ', i: '! ', h: '= ', s: '< ', f: '/pomo ', m: '/med ' };
    for (const [key, text] of Object.entries(expected)) {
        assert.deepEqual(resolve(['n', key]), { type: 'complete', hash: undefined, action: 'new-entry', text });
    }
});

test('an unknown key under n cancels', () => {
    assert.deepEqual(resolve(['n', 'z']), { type: 'cancel' });
    assert.deepEqual(resolve(['n', 't', 'x']), { type: 'cancel' });
});

test('modifier names follow the platform', () => {
    assert.equal(modLabel('MacIntel'), 'Cmd');
    assert.equal(modLabel('iPhone'), 'Cmd');
    assert.equal(modLabel('Win32'), 'Ctrl');
    assert.equal(modLabel('Linux x86_64'), 'Ctrl');
});

test('key combos print the platform modifier and arrow glyphs', () => {
    assert.equal(formatKeys('mod+Shift+Z', 'MacIntel'), 'Cmd+Shift+Z');
    assert.equal(formatKeys('mod+Enter', 'Win32'), 'Ctrl+Enter');
    assert.equal(formatKeys('Alt+Up / Alt+Down', 'Win32'), 'Alt+↑ / Alt+↓');
    assert.equal(formatKeys('Tab / Shift+Tab', 'Win32'), 'Tab / Shift+Tab');
});

test('help groups hold every registry entry: one group per sequence root, then Editor and Global', () => {
    const grouped = helpGroups('MacIntel');
    assert.deepEqual(grouped.map(group => group.title), [...Object.values(SEQUENCES).map(tree => tree.label), 'Editor', 'Global']);
    assert.equal(grouped[0].rows.length, SEQUENCES.g.children.length);
    assert.deepEqual(grouped[0].rows[0], { keys: 'g j', label: 'Journal', help: 'getting-started' });
    assert.deepEqual(grouped.at(-2).rows.map(row => row.keys), EDITOR.map(row => formatKeys(row.keys, 'MacIntel')));
    assert.ok(grouped.at(-1).rows.some(row => row.keys === 'Cmd+K'));
    assert.ok(grouped.at(-1).rows.some(row => row.keys === '?'));
});

test('every sequence row prints its full key path', () => {
    for (const group of helpGroups('Win32').slice(0, -2)) {
        assert.ok(group.rows.every(row => row.keys.includes(' ')));
    }
});

test('isApplePlatform tells Apple platforms from the rest', () => {
    assert.equal(isApplePlatform('MacIntel'), true);
    assert.equal(isApplePlatform('iPhone'), true);
    assert.equal(isApplePlatform('Win32'), false);
    assert.equal(isApplePlatform('Linux x86_64'), false);
});

test('every shortcut row names a Help section that exists', () => {
    const ids = SECTIONS.map(section => section.id);
    for (const row of helpGroups('Win32').flatMap(group => group.rows)) {
        assert.ok(ids.includes(row.help), `${row.keys} -> ${row.help}`);
    }
});

test('g ? goes to Help', () => {
    assert.equal(resolve(['g', '?']).hash, '#/help');
    assert.equal(tooltipFor('Help', '#/help'), 'Help (g ?)');
});
