import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageHeading, sortBlocks, orderAfter, focusAfterDelete, keyAction, gutterTime } from '../src/editor.js';

test('pageHeading gives the YYYY-MM-DD title and the weekday of a local date', () => {
    assert.deepEqual(pageHeading(new Date(2026, 11, 9, 23, 59)), { title: '2026-12-09', weekday: 'Wednesday' });
    assert.deepEqual(pageHeading(new Date(2026, 0, 4)), { title: '2026-01-04', weekday: 'Sunday' });
});

const block = (id, order) => ({ id, data: { order } });

test('sortBlocks orders by order key, ties by id, without mutating the input', () => {
    const input = [block('B', 'c'), block('A', 'c'), block('C', 'b'), block('D', 'bb')];
    const sorted = sortBlocks(input);
    assert.deepEqual(sorted.map(b => b.id), ['C', 'D', 'A', 'B']);
    assert.deepEqual(input.map(b => b.id), ['B', 'A', 'C', 'D']);
});

test('sortBlocks keeps blocks with the same order and id in their input order', () => {
    const twins = [{ ...block('A', 'b'), tag: 1 }, { ...block('A', 'b'), tag: 2 }];
    assert.deepEqual(sortBlocks(twins).map(b => b.tag), [1, 2]);
});

test('orderAfter puts a new block between its neighbour and the next one', () => {
    assert.ok('b' < orderAfter(['b', 'd'], 0) && orderAfter(['b', 'd'], 0) < 'd');
    assert.ok('b' < orderAfter(['b', 'c'], 0) && orderAfter(['b', 'c'], 0) < 'c');
});

test('orderAfter the last block sorts after it, and on an empty page returns a valid first key', () => {
    assert.ok(orderAfter(['b', 'd'], 1) > 'd');
    assert.match(orderAfter([], -1), /^[a-z]*[b-z]$/);
});

test('focusAfterDelete picks the previous block, else the next, else nothing', () => {
    assert.equal(focusAfterDelete(['a', 'b', 'c'], 'c'), 'b');
    assert.equal(focusAfterDelete(['a', 'b', 'c'], 'b'), 'a');
    assert.equal(focusAfterDelete(['a', 'b', 'c'], 'a'), 'b');
    assert.equal(focusAfterDelete(['a'], 'a'), null);
});

test('keyAction maps Cmd-Enter and Ctrl-Enter on an open or done task to toggleTask', () => {
    for (const mod of ['metaKey', 'ctrlKey']) {
        for (const text of ['. buy milk', 'x buy milk', '* . call bank', '* x call bank', '. ']) {
            assert.equal(keyAction({ key: 'Enter', [mod]: true }, text), 'toggleTask', `${mod} ${text}`);
        }
    }
});

test('keyAction does nothing on Cmd-Enter for notes, events and other kinds, or with Shift, Alt or IME composition', () => {
    for (const text of ['', 'a note', '- o well', 'o party', '> moved', '! idea', '~ dropped', '* a priority note']) {
        assert.equal(keyAction({ key: 'Enter', metaKey: true }, text), null, text);
    }
    for (const mod of ['shiftKey', 'altKey', 'isComposing']) {
        assert.equal(keyAction({ key: 'Enter', metaKey: true, [mod]: true }, '. buy'), null, mod);
    }
});

test('keyAction maps a plain Enter to a new block', () => {
    assert.equal(keyAction({ key: 'Enter' }, 'text'), 'newBlock');
    assert.equal(keyAction({ key: 'Enter' }, ''), 'newBlock');
});

test('keyAction maps Enter on an open or done task to newTask', () => {
    for (const text of ['. buy milk', 'x buy milk', '* . call bank', '. a\nsecond line']) {
        assert.equal(keyAction({ key: 'Enter' }, text), 'newTask', text);
    }
});

test('keyAction keeps a plain new block for Enter on notes, events, cancelled tasks and an empty block', () => {
    for (const text of ['', 'a note', '- . not a task', 'o party', '> moved', '! idea', '~ dropped', '* ']) {
        assert.equal(keyAction({ key: 'Enter' }, text), 'newBlock', text);
    }
});

test('keyAction maps Enter on a block holding only its signifier to clearSignifier', () => {
    for (const text of ['. ', 'x ', '* . ', 'o ', '> ']) {
        assert.equal(keyAction({ key: 'Enter' }, text), 'clearSignifier', text);
    }
});

test('keyAction maps Backspace to deleteBlock only when the block is empty', () => {
    assert.equal(keyAction({ key: 'Backspace' }, ''), 'deleteBlock');
    assert.equal(keyAction({ key: 'Backspace' }, 'x'), null);
});

test('keyAction maps Tab to indent and Shift-Tab to outdent, whatever the text', () => {
    assert.equal(keyAction({ key: 'Tab' }, 'text'), 'indent');
    assert.equal(keyAction({ key: 'Tab' }, ''), 'indent');
    assert.equal(keyAction({ key: 'Tab', shiftKey: true }, 'text'), 'outdent');
});

test('keyAction leaves Tab alone with Alt, Ctrl, Meta or IME composition', () => {
    for (const mod of ['altKey', 'ctrlKey', 'metaKey', 'isComposing']) {
        assert.equal(keyAction({ key: 'Tab', [mod]: true }, 'x'), null, mod);
        assert.equal(keyAction({ key: 'Tab', shiftKey: true, [mod]: true }, 'x'), null, mod);
    }
});

test('keyAction maps Alt-ArrowUp and Alt-ArrowDown to moveUp and moveDown, whatever the text', () => {
    assert.equal(keyAction({ key: 'ArrowUp', altKey: true }, 'text'), 'moveUp');
    assert.equal(keyAction({ key: 'ArrowDown', altKey: true }, ''), 'moveDown');
});

test('keyAction leaves arrows alone without Alt, and with Shift, Ctrl, Meta or IME composition', () => {
    assert.equal(keyAction({ key: 'ArrowUp' }, 'x'), null);
    assert.equal(keyAction({ key: 'ArrowDown' }, 'x'), null);
    for (const mod of ['shiftKey', 'ctrlKey', 'metaKey', 'isComposing']) {
        assert.equal(keyAction({ key: 'ArrowUp', altKey: true, [mod]: true }, 'x'), null, mod);
        assert.equal(keyAction({ key: 'ArrowDown', altKey: true, [mod]: true }, 'x'), null, mod);
    }
});

test('keyAction ignores modified keys and IME composition', () => {
    for (const mod of ['shiftKey', 'altKey', 'ctrlKey', 'metaKey', 'isComposing']) {
        assert.equal(keyAction({ key: 'Enter', [mod]: true }, 'x'), null, mod);
        assert.equal(keyAction({ key: 'Backspace', [mod]: true }, ''), null, mod);
    }
    assert.equal(keyAction({ key: 'a' }, ''), null);
});

test('orderAfter repeated at the same spot keeps strictly increasing keys', () => {
    const orders = ['b'];
    for (let i = 0; i < 30; i++) orders.splice(1, 0, orderAfter(orders, 0));
    assert.deepEqual([...orders].sort(), orders);
    assert.equal(new Set(orders).size, orders.length);
});

test('gutterTime formats a stored timestamp as zero-padded HH:MM in local time', () => {
    assert.equal(gutterTime(new Date(2026, 11, 9, 7, 5, 59).toISOString()), '07:05');
    assert.equal(gutterTime(new Date(2026, 11, 9, 23, 59).toISOString()), '23:59');
    assert.equal(gutterTime(new Date(2026, 11, 9, 0, 0).toISOString()), '00:00');
});

test('gutterTime is empty for a missing or unparseable timestamp', () => {
    assert.equal(gutterTime(undefined), '');
    assert.equal(gutterTime('x'), '');
});

test('keyAction maps Cmd-Z and Ctrl-Z to undo, and Shift with either to redo', () => {
    assert.equal(keyAction({ key: 'z', metaKey: true }, 'x'), 'undo');
    assert.equal(keyAction({ key: 'z', ctrlKey: true }, 'x'), 'undo');
    assert.equal(keyAction({ key: 'Z', metaKey: true, shiftKey: true }, 'x'), 'redo');
    assert.equal(keyAction({ key: 'Z', ctrlKey: true, shiftKey: true }, ''), 'redo');
});

test('keyAction leaves Z alone without Cmd or Ctrl, with Alt, or during IME composition', () => {
    assert.equal(keyAction({ key: 'z' }, 'x'), null);
    assert.equal(keyAction({ key: 'Z', shiftKey: true }, 'x'), null);
    assert.equal(keyAction({ key: 'z', metaKey: true, altKey: true }, 'x'), null);
    assert.equal(keyAction({ key: 'z', metaKey: true, isComposing: true }, 'x'), null);
});
