import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHistory, change } from '../src/undo.js';

const data = (text, extra = {}) => ({ pageId: 'page:p', parentId: null, order: 'b', text, createdAt: 't', ...extra });
const rec = (id, hlc, d, base = null) => ({ id, type: 'block', hlc, base, deleted: d === null, data: d ?? {} });
const gone = (record, hlc = 'h2') => rec(record.id, hlc, null, record.hlc);

function world(...records) {
    const current = new Map(records.map(record => [record.id, record]));
    let n = 0;
    return {
        current,
        tick: () => `z${String(++n).padStart(4, '0')}`,
        lookup: id => current.get(id),
        apply: written => written.forEach(record => current.set(record.id, record)),
    };
}

const drain = (history, w) => {
    let steps = 0;
    for (let written = history.undo(w.lookup, w.tick); written; written = history.undo(w.lookup, w.tick)) {
        w.apply(written);
        steps++;
    }
    return steps;
};

test('undo writes the previous text as a new version based on the current one', () => {
    const history = createHistory();
    history.push([change(rec('A', 'h1', data('one')), rec('A', 'h2', data('two'), 'h1'))]);
    const w = world(rec('A', 'h2', data('two'), 'h1'));
    const written = history.undo(w.lookup, w.tick);
    assert.equal(written.length, 1);
    assert.equal(written[0].id, 'A');
    assert.equal(written[0].data.text, 'one');
    assert.equal(written[0].base, 'h2');
    assert.equal(written[0].deleted, false);
    assert.ok(written[0].hlc > 'h2');
});

test('undo and redo with nothing on the stack return null', () => {
    const w = world();
    assert.equal(createHistory().undo(w.lookup, w.tick), null);
    assert.equal(createHistory().redo(w.lookup, w.tick), null);
});

test('redo reapplies what undo took back, as another new version', () => {
    const history = createHistory();
    history.push([change(rec('A', 'h1', data('one')), rec('A', 'h2', data('two'), 'h1'))]);
    const w = world(rec('A', 'h2', data('two'), 'h1'));
    w.apply(history.undo(w.lookup, w.tick));
    const undone = w.current.get('A');
    const [redone] = history.redo(w.lookup, w.tick);
    assert.equal(redone.data.text, 'two');
    assert.equal(redone.base, undone.hlc);
    assert.ok(redone.hlc > undone.hlc);
    assert.equal(history.redo(w.lookup, w.tick), null);
});

test('steps undo in reverse order', () => {
    const history = createHistory();
    const moved = order => rec('A', `h${order}`, data('a', { order }));
    history.push([change(rec('A', 'h1', data('a')), moved('c'))]);
    history.push([change(moved('c'), moved('d'))]);
    const w = world(moved('d'));
    w.apply(history.undo(w.lookup, w.tick));
    assert.equal(w.current.get('A').data.order, 'c');
    w.apply(history.undo(w.lookup, w.tick));
    assert.equal(w.current.get('A').data.order, 'b');
    assert.equal(history.undo(w.lookup, w.tick), null);
});

test('a new step after an undo clears the redo stack', () => {
    const history = createHistory();
    history.push([change(rec('A', 'h1', data('one')), rec('A', 'h2', data('two')))]);
    const w = world(rec('A', 'h2', data('two')));
    w.apply(history.undo(w.lookup, w.tick));
    history.push([change(w.current.get('A'), rec('A', 'h9', data('three')))]);
    assert.equal(history.redo(w.lookup, w.tick), null);
});

test('undo of a move restores only the moved fields and leaves a later text change alone', () => {
    const history = createHistory();
    history.push([change(rec('A', 'h1', data('x')), rec('A', 'h2', data('x', { parentId: 'P', order: 'c' })))]);
    const w = world(rec('A', 'h3', data('x edited', { parentId: 'P', order: 'c' })));
    const [written] = history.undo(w.lookup, w.tick);
    assert.equal(written.data.text, 'x edited');
    assert.equal(written.data.parentId, null);
    assert.equal(written.data.order, 'b');
});

test('undo of a subtree delete writes every block back un-deleted with its previous data, and redo deletes them again', () => {
    const history = createHistory();
    const parent = rec('P', 'h1', data('parent'));
    const child = rec('C', 'h1', data('child', { parentId: 'P' }));
    const grand = rec('G', 'h1', data('grand', { parentId: 'C' }));
    history.push([change(parent, gone(parent)), change(child, gone(child)), change(grand, gone(grand))]);
    const w = world(gone(parent), gone(child), gone(grand));
    const written = history.undo(w.lookup, w.tick);
    assert.deepEqual(written.map(record => record.id).sort(), ['C', 'G', 'P']);
    for (const record of written) {
        assert.equal(record.deleted, false);
        assert.equal(record.base, 'h2');
    }
    assert.deepEqual(written.find(record => record.id === 'G').data, data('grand', { parentId: 'C' }));
    w.apply(written);
    const redone = history.redo(w.lookup, w.tick);
    assert.deepEqual(redone.map(record => record.id).sort(), ['C', 'G', 'P']);
    for (const record of redone) {
        assert.equal(record.deleted, true);
        assert.deepEqual(record.data, {});
    }
});

test('undo of a new block deletes it, and redo brings it back with its data', () => {
    const history = createHistory();
    history.push([change(null, rec('N', 'h1', data('fresh')))]);
    const w = world(rec('N', 'h1', data('fresh')));
    const [removed] = history.undo(w.lookup, w.tick);
    assert.equal(removed.deleted, true);
    w.apply([removed]);
    const [back] = history.redo(w.lookup, w.tick);
    assert.equal(back.deleted, false);
    assert.deepEqual(back.data, data('fresh'));
});

test('typing in one block within the pause is one step', () => {
    const history = createHistory({ pause: 1000 });
    const typed = (from, to) => change(rec('A', 'h', data(from)), rec('A', 'h', data(to)));
    history.push([typed('', 'a')], { group: 'text:A', now: 0 });
    history.push([typed('a', 'ab')], { group: 'text:A', now: 400 });
    history.push([typed('ab', 'abc')], { group: 'text:A', now: 900 });
    const w = world(rec('A', 'h', data('abc')));
    w.apply(history.undo(w.lookup, w.tick));
    assert.equal(w.current.get('A').data.text, '');
    assert.equal(history.undo(w.lookup, w.tick), null);
});

test('a pause longer than the limit, a different block, or a seal each start a new step', () => {
    const history = createHistory({ pause: 1000 });
    const typed = (id, from, to) => change(rec(id, 'h', data(from)), rec(id, 'h', data(to)));
    history.push([typed('A', '', 'a')], { group: 'text:A', now: 0 });
    history.push([typed('A', 'a', 'ab')], { group: 'text:A', now: 1500 });
    history.push([typed('B', '', 'x')], { group: 'text:B', now: 1600 });
    history.seal();
    history.push([typed('B', 'x', 'xy')], { group: 'text:B', now: 1700 });
    const w = world(rec('A', 'h', data('ab')), rec('B', 'h', data('xy')));
    assert.equal(drain(history, w), 4);
});

test('the pause is measured from the last keystroke, not the first', () => {
    const history = createHistory({ pause: 1000 });
    const typed = (from, to) => change(rec('A', 'h', data(from)), rec('A', 'h', data(to)));
    history.push([typed('', 'a')], { group: 'text:A', now: 0 });
    history.push([typed('a', 'ab')], { group: 'text:A', now: 800 });
    history.push([typed('ab', 'abc')], { group: 'text:A', now: 1600 });
    const w = world(rec('A', 'h', data('abc')));
    assert.equal(drain(history, w), 1);
});

test('a folded step takes over the typing step of its group, whatever the pause, and starts from its own before; not across a seal', () => {
    const history = createHistory({ pause: 1000 });
    const edit = (from, to) => change(rec('A', 'h', from), rec('A', 'h', to));
    history.push([change(null, rec('A', 'h', data('mid /move x')))], { group: 'text:A', now: 0 });
    history.push([edit(data('mid'), data('mid', { pageId: 'page:x' }))], { group: 'text:A', fold: true, now: 60000 });
    const w = world(rec('A', 'h', data('mid', { pageId: 'page:x' })));
    w.apply(history.undo(w.lookup, w.tick));
    assert.deepEqual(w.current.get('A').data, data('mid'));
    assert.equal(w.current.get('A').deleted, false);
    assert.equal(history.undo(w.lookup, w.tick), null);

    const sealed = createHistory({ pause: 1000 });
    sealed.push([edit(data('mid'), data('mid /move x'))], { group: 'text:A', now: 0 });
    sealed.seal();
    sealed.push([edit(data('mid /move x'), data('mid'))], { group: 'text:A', fold: true, now: 10 });
    assert.equal(drain(sealed, world(rec('A', 'h', data('mid')))), 2);
});

test('a structural step is never merged with the typing around it', () => {
    const history = createHistory();
    const typed = (from, to) => change(rec('A', 'h', data(from)), rec('A', 'h', data(to)));
    history.push([typed('', 'a')], { group: 'text:A', now: 0 });
    history.push([change(rec('A', 'h', data('a')), rec('A', 'h', data('a', { order: 'c' })))], { now: 10 });
    history.push([typed('a', 'ab')], { group: 'text:A', now: 20 });
    const w = world(rec('A', 'h', data('ab', { order: 'c' })));
    assert.equal(drain(history, w), 3);
});

test('typing after an undo does not merge into the step that was undone', () => {
    const history = createHistory();
    const typed = (from, to) => change(rec('A', 'h', data(from)), rec('A', 'h', data(to)));
    history.push([typed('', 'a')], { group: 'text:A', now: 0 });
    history.push([typed('a', 'ab')], { group: 'text:A', now: 10 });
    const w = world(rec('A', 'h', data('ab')));
    w.apply(history.undo(w.lookup, w.tick));
    history.push([typed('', 'z')], { group: 'text:A', now: 50 });
    history.push([typed('z', 'zz')], { group: 'text:A', now: 60 });
    assert.equal(history.redo(w.lookup, w.tick), null);
    assert.equal(drain(history, w), 1);
});

test('a step that ends where it began is skipped by undo, which takes back the one before it', () => {
    const history = createHistory();
    history.push([change(rec('A', 'h1', data('a')), rec('A', 'h2', data('b')))]);
    history.push([change(rec('A', 'h2', data('b')), rec('A', 'h3', data('c')))], { group: 'text:A', now: 0 });
    history.push([change(rec('A', 'h3', data('c')), rec('A', 'h4', data('b')))], { group: 'text:A', now: 5 });
    const w = world(rec('A', 'h4', data('b')));
    const written = history.undo(w.lookup, w.tick);
    assert.equal(written.length, 1);
    assert.equal(written[0].data.text, 'a');
});

test('a block already deleted elsewhere is not deleted again, and an unknown record is skipped', () => {
    const history = createHistory();
    history.push([change(null, rec('N', 'h1', data('n')))]);
    history.push([change(rec('Z', 'h1', data('z')), rec('Z', 'h2', data('y')))]);
    const w = world(rec('N', 'h5', null, 'h1'));
    assert.equal(history.undo(w.lookup, w.tick), null);
});

test('undo and redo of an edit do not bring back a block that was deleted after it', () => {
    const history = createHistory();
    history.push([change(rec('A', 'h1', data('one')), rec('A', 'h2', data('two')))]);
    const w = world(gone(rec('A', 'h2', data('two'))));
    assert.equal(history.undo(w.lookup, w.tick), null);
    assert.equal(history.redo(w.lookup, w.tick), null);
    assert.equal(w.current.get('A').deleted, true);
});

test('undo and redo of an edit that dropped a field bring it back and drop it again', () => {
    const history = createHistory();
    history.push([change(rec('A', 'h1', data('. march x', { dateOverride: false })), rec('A', 'h2', data('. mar x')))]);
    const w = world(rec('A', 'h2', data('. mar x')));
    const [undone] = history.undo(w.lookup, w.tick);
    assert.equal(undone.data.text, '. march x');
    assert.equal(undone.data.dateOverride, false);
    w.apply([undone]);
    const [redone] = history.redo(w.lookup, w.tick);
    assert.equal(redone.data.text, '. mar x');
    assert.ok(!('dateOverride' in redone.data));
});
