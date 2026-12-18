import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register, takeFocus, commit, travel, sync, flushSync } from '../src/session.js';
import { onWrite } from '../src/store.js';
import { newBlock, editRecord } from '../src/records.js';

let tick = 0;
const hlc = () => `${String(2000 + ++tick).padStart(13, '0')}-0000-dev`;
const clock = { tick: hlc };

const original = id => newBlock({ id, pageId: 'page:p', parentId: null, order: 'b', text: 'one', createdAt: '2026-06-15T09:00:00.000Z' }, hlc());

// A page that claims every record it is shown and remembers where focus was sent.
function fakePage(name) {
    const page = {
        name,
        shown: [],
        focused: [],
        released: 0,
        release: () => { page.released++; },
        show: records => {
            page.shown.push(...records.map(record => record.id));
            return { target: records[0]?.id ?? null, fallback: null };
        },
        focusOn: key => page.focused.push(key),
    };
    return page;
}

// Records an edit the way a screen does: a new version of the record, committed.
function edit(record, text) {
    const written = [];
    const next = editRecord(record, { text }, hlc());
    commit(saved => written.push(saved), [[record, next]]);
    return { next, written };
}

test('commit saves the new version of every change and puts them on the undo stack as one step', () => {
    const record = original('c1');
    const { next, written } = edit(record, 'two');
    assert.deepEqual(written, [next]);

    const undone = [];
    travel('undo', clock, saved => undone.push(saved));
    assert.equal(undone.length, 1);
    assert.equal(undone[0].data.text, 'one');
});

test('undo and redo send focus to the page that has focus, even when another page was registered first', () => {
    const journal = fakePage('journal');
    const tasks = fakePage('tasks');
    register(journal);
    register(tasks);
    takeFocus(tasks, false);

    edit(original('f1'), 'two');
    travel('undo', clock, () => {});
    assert.deepEqual(tasks.focused, ['f1']);
    assert.deepEqual(journal.focused, []);
    assert.deepEqual(journal.shown, ['f1']);
});

test('taking focus releases the page that had it', () => {
    const first = fakePage('first');
    const second = fakePage('second');
    register(first);
    register(second);
    takeFocus(first, false);
    takeFocus(second, true);
    assert.equal(first.released, 1);
    assert.equal(second.released, 0);
    takeFocus(second, true);
    assert.equal(second.released, 0);
});

test('sync shows records on every page but the one that made the edit, and moves no focus', () => {
    const editing = fakePage('editing');
    const other = fakePage('other');
    register(editing);
    register(other);
    sync([original('s1')], editing);
    assert.deepEqual(editing.shown, []);
    assert.deepEqual(other.shown, ['s1']);
    assert.deepEqual(other.focused, []);
});

test('commit forwards { silent } to save and flushSync notifies only when ids are non-empty', () => {
    const calls = [];
    const record = original('fs1');
    const next = editRecord(record, { text: 'two' }, hlc());
    commit((saved, options) => calls.push({ saved, options }), [[record, next]], null, { silent: true });
    assert.deepEqual(calls, [{ saved: next, options: { silent: true } }]);

    const written = [];
    onWrite(ids => written.push(ids));
    try {
        flushSync([]);
        assert.deepEqual(written, []);
        flushSync(['fs1']);
        assert.deepEqual(written, [['fs1']]);
    } finally {
        onWrite(() => {});
    }
});
