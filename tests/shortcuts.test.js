import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECTIONS } from '../src/help.js';
import { resolve, children, isRoot, tooltipFor, modLabel, isApplePlatform, formatKeys, helpGroups, SEQUENCES, EDITOR } from '../src/shortcuts.js';

test('a root key alone is pending and lists its children', () => {
    assert.equal(resolve(['g']).type, 'pending');
    assert.deepEqual(children(['g']).map(child => child.key), ['j', 'd', 't', 'p', 'c', 'f', 'h', 's', '/']);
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
    const expected = { j: '#/', t: '#/tasks', p: '#/pages', c: '#/calendar', f: '#/future', h: '#/habits', s: '#/settings', '/': '#/help' };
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
    assert.deepEqual(children(['n']).map(child => child.key), ['t', 'p', 'e', 'n', 'i', 'h', 's', 'f', 'm', 'g']);
});

test('each n key completes with the signifier text to prefill', () => {
    const expected = { t: '. ', p: '* . ', e: 'o ', n: '- ', i: '! ', h: '= ', s: '< ', f: '/pomo ', m: '/med ' };
    for (const [key, text] of Object.entries(expected)) {
        assert.deepEqual(resolve(['n', key]), { type: 'complete', hash: undefined, action: 'new-entry', text });
    }
    assert.deepEqual(resolve(['n', 'g']), { type: 'complete', hash: undefined, action: 'new-page' });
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

test('g / goes to Help', () => {
    assert.equal(resolve(['g', '/']).hash, '#/help');
    assert.equal(tooltipFor('Help', '#/help'), 'Help (g /)');
});

import { leaderKeys, inBlockKeys, readLeader, DEFAULT_LEADER, LEADER_KEY, LEADERS, roots } from '../src/shortcuts.js';

const key = (code, mods = {}) => ({ code, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...mods });

test('the Alt leader starts g or n from event.code, whatever key Option typed', () => {
    assert.deepEqual(leaderKeys({ ...key('KeyN', { altKey: true }), key: '˜' }, 'alt'), ['n']);
    assert.deepEqual(leaderKeys(key('KeyG', { altKey: true }), 'alt'), ['g']);
    assert.equal(leaderKeys(key('KeyT', { altKey: true }), 'alt'), null);
    assert.equal(leaderKeys(key('KeyN', { altKey: true, ctrlKey: true }), 'alt'), null);
    assert.equal(leaderKeys(key('KeyN'), 'alt'), null);
});

test('Ctrl+; and Ctrl+d are leaders followed by the root', () => {
    assert.deepEqual(leaderKeys(key('Semicolon', { ctrlKey: true }), 'ctrl-semicolon'), []);
    assert.deepEqual(leaderKeys(key('KeyD', { ctrlKey: true }), 'ctrl-d'), []);
    assert.equal(leaderKeys(key('KeyD', { metaKey: true }), 'ctrl-d'), null);
    assert.equal(leaderKeys(key('KeyD', { ctrlKey: true }), 'ctrl-semicolon'), null);
    assert.equal(leaderKeys(key('KeyN', { altKey: true }), 'ctrl-d'), null);
});

test('Off matches no leader', () => {
    for (const event of [key('KeyN', { altKey: true }), key('Semicolon', { ctrlKey: true }), key('KeyD', { ctrlKey: true })]) {
        assert.equal(leaderKeys(event, 'off'), null);
    }
});

test('inBlockKeys writes the sequence for each leader', () => {
    assert.equal(inBlockKeys('g c', 'alt'), 'Alt+g c');
    assert.equal(inBlockKeys('n t', 'ctrl-semicolon'), 'Ctrl+; n t');
    assert.equal(inBlockKeys('n t', 'ctrl-d'), 'Ctrl+d n t');
    assert.equal(inBlockKeys('n t', 'off'), 'Esc first');
});

test('tooltips add the in-block form when a leader is given', () => {
    assert.equal(tooltipFor('Calendar', '#/calendar', 'alt'), 'Calendar (g c · in a block: Alt+g c)');
    assert.equal(tooltipFor('Calendar', '#/calendar', 'off'), 'Calendar (g c · in a block: Esc first)');
});

test('readLeader falls back to the default for a missing, unknown or unreadable value', () => {
    const store = value => ({ getItem: name => (name === LEADER_KEY ? value : null) });
    assert.equal(readLeader(store(null)), DEFAULT_LEADER);
    assert.equal(readLeader(store('nope')), DEFAULT_LEADER);
    assert.equal(readLeader(store('ctrl-d')), 'ctrl-d');
    assert.equal(readLeader({ getItem() { throw new Error('blocked'); } }), DEFAULT_LEADER);
});

test('p s toggles the favourite on the page screen only', () => {
    assert.deepEqual(resolve(['p'], 'page'), { type: 'pending' });
    assert.deepEqual(resolve(['p', 's'], 'page'), { type: 'complete', hash: undefined, action: 'toggle-favourite' });
    assert.deepEqual(resolve(['p'], 'journal'), { type: 'cancel' });
    assert.deepEqual(resolve(['p', 's']), { type: 'cancel' });
    assert.equal(isRoot('p', 'page'), true);
    assert.equal(isRoot('p', 'journal'), false);
});

test('the next-key overlay lists the Page branch only on the page screen', () => {
    assert.deepEqual(roots('page').map(root => root.key), ['g', 'n', 'p']);
    assert.deepEqual(roots('journal').map(root => root.key), ['g', 'n']);
    assert.deepEqual(children(['p'], 'page').map(child => child.label), ['Star']);
    assert.deepEqual(children(['p'], 'journal'), []);
});

test('the Alt leader starts p on the page screen only', () => {
    assert.deepEqual(leaderKeys(key('KeyP', { altKey: true }), 'alt', 'page'), ['p']);
    assert.equal(leaderKeys(key('KeyP', { altKey: true }), 'alt', 'journal'), null);
    assert.equal(leaderKeys(key('KeyP', { altKey: true }), 'alt'), null);
    assert.equal(inBlockKeys('p s', 'alt'), 'Alt+p s');
    assert.equal(inBlockKeys('p s', 'ctrl-semicolon'), 'Ctrl+; p s');
    assert.equal(inBlockKeys('p s', 'ctrl-d'), 'Ctrl+d p s');
});

test('help lists p s and the Alt leader label names Alt+p', () => {
    const rows = helpGroups('Win32').flatMap(group => group.rows);
    assert.equal(rows.find(row => row.keys === 'p s')?.help, 'pages');
    assert.equal(LEADERS.find(leader => leader.id === 'alt').label, 'Alt+g / Alt+n / Alt+p');
});
