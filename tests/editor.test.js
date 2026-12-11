import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageHeading, sortBlocks, orderAfter, focusAfterDelete, keyAction, gutterTime, detectTrigger, suggest, accept, bracketEdit, completionKey, moveSelection, placePopup } from '../src/editor.js';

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

test('detectTrigger opens the action mode for a slash at the start of the line or after a space', () => {
    assert.deepEqual(detectTrigger('/'), { mode: 'actions', start: 0, query: '' });
    assert.deepEqual(detectTrigger('/ta'), { mode: 'actions', start: 0, query: 'ta' });
    assert.deepEqual(detectTrigger('buy milk /ta'), { mode: 'actions', start: 9, query: 'ta' });
    assert.deepEqual(detectTrigger('first line\n/pri'), { mode: 'actions', start: 11, query: 'pri' });
});

test('detectTrigger ignores a slash inside a word, a path or a URL', () => {
    for (const text of ['a/b', 'a/', 'http://x', '. and/or', 'x//ta']) {
        assert.equal(detectTrigger(text), null, text);
    }
});

test('detectTrigger closes once the query holds a space or a line break, or no slash is left', () => {
    assert.equal(detectTrigger('/task '), null);
    assert.equal(detectTrigger('/task buy'), null);
    assert.equal(detectTrigger('/task\n'), null);
    assert.equal(detectTrigger('plain text'), null);
    assert.equal(detectTrigger(''), null);
});

test('detectTrigger keeps the action mode open for /pomo and /med with a trailing space and typed arguments', () => {
    assert.deepEqual(detectTrigger('/pomo '), { mode: 'actions', start: 0, query: 'pomo' });
    assert.deepEqual(detectTrigger('/pomo 20 write'), { mode: 'actions', start: 0, query: 'pomo' });
    assert.deepEqual(detectTrigger('/med '), { mode: 'actions', start: 0, query: 'med' });
    assert.deepEqual(detectTrigger('/med 10'), { mode: 'actions', start: 0, query: 'med' });
    assert.equal(detectTrigger('/pomo\n'), null);
    assert.equal(detectTrigger('/pomodoro '), null);
    assert.equal(detectTrigger('/pomo 20\nplain'), null);
});

test('accepting /pomo with arguments typed keeps them', () => {
    const trigger = detectTrigger('/pomo 20 write');
    const [item] = suggest('actions', trigger.query);
    assert.deepEqual(accept('/pomo 20 write', trigger, 14, item), { text: '/pomo 20 write', caret: 14, continues: true });
});

test('detectTrigger reads the slash nearest the caret', () => {
    assert.deepEqual(detectTrigger('/task and /do'), { mode: 'actions', start: 10, query: 'do' });
});

test('suggest lists every alias for an empty query, in the documented order', () => {
    assert.deepEqual(suggest('actions', '').map(item => item.name), ['note', 'task', 'done', 'migrate', 'schedule', 'cancel', 'event', 'idea', 'priority', 'habit', 'move', 'pomo', 'med', 'date', 'future']);
});

test('suggest matches the alias name case-insensitively, prefix matches before substring matches', () => {
    assert.deepEqual(suggest('actions', 'ta').map(item => item.name), ['task']);
    assert.deepEqual(suggest('actions', 'TA').map(item => item.name), ['task']);
    assert.deepEqual(suggest('actions', 'e').map(item => item.name), ['event', 'note', 'done', 'migrate', 'schedule', 'cancel', 'idea', 'move', 'med', 'date', 'future']);
});

test('accepting /pomo or /med leaves the command to finish typing', () => {
    const [pomo] = suggest('actions', 'po');
    assert.deepEqual(accept('/po', { mode: 'actions', start: 0, query: 'po' }, 3, pomo), { text: '/pomo ', caret: 6, continues: true });
    const [med] = suggest('actions', 'med');
    assert.deepEqual(accept('/med', { mode: 'actions', start: 0, query: 'med' }, 4, med), { text: '/med ', caret: 5, continues: true });
});

test('accepting /date removes the command and asks for the date editor', () => {
    const [date] = suggest('actions', 'date');
    assert.equal(date.name, 'date');
    assert.deepEqual(accept('o dentist /da', { mode: 'actions', start: 10, query: 'da' }, 13, date), { text: 'o dentist', caret: 9, editDate: 'day' });
});

test('accepting /future removes the command and asks for the month editor', () => {
    const [future] = suggest('actions', 'fut');
    assert.equal(future.name, 'future');
    assert.deepEqual(accept('. renew passport /fut', { mode: 'actions', start: 17, query: 'fut' }, 21, future), { text: '< renew passport', caret: 16, editDate: 'month' });
});

test('/future makes a note a `<` block, and /date makes a note a task', () => {
    const [future] = suggest('actions', 'fut');
    const [date] = suggest('actions', 'date');
    assert.deepEqual(accept('do something /fut', { mode: 'actions', start: 13, query: 'fut' }, 17, future), { text: '< do something', caret: 14, editDate: 'month' });
    assert.deepEqual(accept('- hello /da', { mode: 'actions', start: 8, query: 'da' }, 11, date), { text: '. hello', caret: 7, editDate: 'day' });
    assert.deepEqual(accept('o dentist /da', { mode: 'actions', start: 10, query: 'da' }, 13, date), { text: 'o dentist', caret: 9, editDate: 'day' });
});

test('suggest returns nothing when no alias matches', () => {
    assert.deepEqual(suggest('actions', 'zzz'), []);
    assert.deepEqual(suggest('actions', 'goal'), []);
});

const alias = name => suggest('actions', name).find(item => item.name === name);
const run = (text, name) => {
    const caret = text.length;
    const trigger = detectTrigger(text);
    return accept(text, trigger, caret, alias(name));
};

test('accept removes the slash query and writes the alias signifier as the block prefix', () => {
    assert.deepEqual(run('/ta', 'task'), { text: '. ', caret: 2 });
    assert.deepEqual(run('/', 'done'), { text: 'x ', caret: 2 });
    assert.deepEqual(run('/mi', 'migrate'), { text: '> ', caret: 2 });
    assert.deepEqual(run('/ca', 'cancel'), { text: '~ ', caret: 2 });
    assert.deepEqual(run('/ev', 'event'), { text: 'o ', caret: 2 });
    assert.deepEqual(run('call bank /sch', 'schedule'), { text: '< call bank ', caret: 12 });
    assert.deepEqual(run('/id', 'idea'), { text: '! ', caret: 2 });
});

test('accept /note drops the signifier of the block and keeps what was typed', () => {
    assert.deepEqual(run('/no', 'note'), { text: '', caret: 0 });
    assert.deepEqual(run('. buy milk /no', 'note'), { text: 'buy milk ', caret: 9 });
});

test('accept rewrites an existing signifier and keeps the priority and the rest', () => {
    assert.deepEqual(run('. buy milk /do', 'done'), { text: 'x buy milk ', caret: 11 });
    assert.deepEqual(run('* . call bank /ca', 'cancel'), { text: '* ~ call bank ', caret: 14 });
});

test('accept /priority toggles the star, whatever the signifier', () => {
    assert.deepEqual(run('/pri', 'priority'), { text: '* ', caret: 2 });
    assert.deepEqual(run('. call bank /pri', 'priority'), { text: '* . call bank ', caret: 14 });
    assert.deepEqual(run('* . call bank /pri', 'priority'), { text: '. call bank ', caret: 12 });
});

test('accept keeps the caret where the slash was, after the changed prefix', () => {
    const text = 'x done\nnext /ta';
    const result = accept(text, detectTrigger(text), text.length, alias('task'));
    assert.equal(result.text, '. done\nnext ');
    assert.equal(result.caret, result.text.length);
});

test('completionKey maps the popup keys: arrows select, Enter and Tab accept, Escape closes', () => {
    assert.equal(completionKey({ key: 'ArrowDown' }), 'next');
    assert.equal(completionKey({ key: 'ArrowUp' }), 'prev');
    assert.equal(completionKey({ key: 'Enter' }), 'accept');
    assert.equal(completionKey({ key: 'Tab' }), 'accept');
    assert.equal(completionKey({ key: 'Escape' }), 'close');
});

test('completionKey leaves other keys, modified keys and IME composition to the editor', () => {
    assert.equal(completionKey({ key: 'a' }), null);
    assert.equal(completionKey({ key: 'Backspace' }), null);
    for (const mod of ['shiftKey', 'altKey', 'ctrlKey', 'metaKey', 'isComposing']) {
        for (const key of ['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape']) {
            assert.equal(completionKey({ key, [mod]: true }), null, `${mod} ${key}`);
        }
    }
});

test('moveSelection wraps around the list in both directions', () => {
    assert.equal(moveSelection(0, 3, 1), 1);
    assert.equal(moveSelection(2, 3, 1), 0);
    assert.equal(moveSelection(0, 3, -1), 2);
    assert.equal(moveSelection(1, 3, -1), 0);
});

test('placePopup puts the popup under the caret when there is room', () => {
    const place = placePopup({ caret: { top: 24, left: 40, height: 24 }, boxWidth: 600, boxHeight: 56, room: 500, above: 100, count: 8 });
    assert.deepEqual(place, { left: 40, top: 48, width: 224 });
});

test('placePopup keeps the popup inside the box width, shrinking it in a narrow box', () => {
    const near = placePopup({ caret: { top: 0, left: 250, height: 24 }, boxWidth: 290, boxHeight: 32, room: 500, above: 0, count: 2 });
    assert.deepEqual([near.left, near.width], [66, 224]);
    const narrow = placePopup({ caret: { top: 0, left: 100, height: 24 }, boxWidth: 180, boxHeight: 32, room: 500, above: 0, count: 2 });
    assert.deepEqual([narrow.left, narrow.width], [0, 180]);
});

test('placePopup flips above the caret when the room below is short and the room above is larger', () => {
    const flipped = placePopup({ caret: { top: 48, left: 0, height: 24 }, boxWidth: 290, boxHeight: 80, room: 60, above: 400, count: 8 });
    assert.deepEqual(flipped, { left: 0, bottom: 36, width: 224 });
    const stays = placePopup({ caret: { top: 0, left: 0, height: 24 }, boxWidth: 290, boxHeight: 32, room: 60, above: 10, count: 8 });
    assert.equal(stays.top, 24);
});

test('placePopup fits a short list below the caret in less room than a long one', () => {
    const args = { caret: { top: 0, left: 0, height: 24 }, boxWidth: 290, boxHeight: 32, room: 80, above: 400 };
    assert.equal(placePopup({ ...args, count: 1 }).top, 24);
    assert.equal(placePopup({ ...args, count: 8 }).bottom, 36);
});

test('detectTrigger opens page search for [[ and gives the query after it', () => {
    assert.deepEqual(detectTrigger('['), null);
    assert.deepEqual(detectTrigger('[['), { mode: 'link', start: 0, query: '' });
    assert.deepEqual(detectTrigger('Dune [[read'), { mode: 'link', start: 5, query: 'read' });
    assert.deepEqual(detectTrigger('Dune [[reading/bo'), { mode: 'link', start: 5, query: 'reading/bo' });
    assert.deepEqual(detectTrigger('Dune [[two words'), { mode: 'link', start: 5, query: 'two words' });
    assert.deepEqual(detectTrigger('one\ntwo [[x'), { mode: 'link', start: 8, query: 'x' });
});

test('detectTrigger closes page search once the link is closed or the line ends', () => {
    assert.equal(detectTrigger('Dune [[reading]]'), null);
    assert.equal(detectTrigger('Dune [[reading]] and'), null);
    assert.equal(detectTrigger('Dune [[read\n'), null);
    assert.deepEqual(detectTrigger('[[a]] and [[b'), { mode: 'link', start: 10, query: 'b' });
});

test('detectTrigger opens tag search for # at the start of the line or after a space', () => {
    assert.deepEqual(detectTrigger('#'), { mode: 'tag', start: 0, query: '' });
    assert.deepEqual(detectTrigger('#ide'), { mode: 'tag', start: 0, query: 'ide' });
    assert.deepEqual(detectTrigger('call bank #ho'), { mode: 'tag', start: 10, query: 'ho' });
    assert.deepEqual(detectTrigger('first\n#a/b'), { mode: 'tag', start: 6, query: 'a/b' });
});

test('detectTrigger ignores a # inside a word or URL, and closes at a space', () => {
    for (const text of ['issue#12', 'https://example.com/#top', '# heading', '#idea ', 'a#b']) {
        assert.equal(detectTrigger(text), null, text);
    }
});

test('detectTrigger prefers [[ over a # inside the unclosed link', () => {
    assert.deepEqual(detectTrigger('[[a #b'), { mode: 'link', start: 0, query: 'a #b' });
});

const sources = { pages: query => [{ id: 'page:reading/books', title: 'reading/books' }, { id: 'page:reading', title: 'reading' }].filter(page => page.title.includes(query)) };
const labels = (mode, query) => suggest(mode, query, sources).map(item => item.label);

test('suggest in page search lists matching pages and always ends with Create page', () => {
    assert.deepEqual(labels('link', 'read'), ['reading/books', 'reading', "Create page 'read'"]);
    assert.deepEqual(labels('link', 'nothing'), ["Create page 'nothing'"]);
    assert.deepEqual(labels('tag', 'read'), ['reading/books', 'reading', "Create page 'read'"]);
});

test('suggest in page search offers nothing for an empty query', () => {
    assert.deepEqual(suggest('link', '', sources), []);
    assert.deepEqual(suggest('link', '  ', sources), []);
    assert.deepEqual(suggest('tag', '', sources), []);
});

test('suggest in page search trims the query it creates a page from', () => {
    assert.deepEqual(labels('link', ' new page '), ["Create page 'new page'"]);
});

const choose = (mode, text, query, title) => {
    const trigger = detectTrigger(text);
    assert.equal(trigger.mode, mode);
    return accept(text, trigger, text.length, suggest(mode, query, sources).find(item => item.title === title));
};

test('accept a page for [[ closes the link and puts the caret after it', () => {
    assert.deepEqual(choose('link', 'Dune [[read', 'read', 'reading/books'), { text: 'Dune [[reading/books]]', caret: 22 });
});

test('accept for [[ takes over the ]] that auto-close put after the caret', () => {
    const text = 'Dune [[read]] and more';
    const caret = 'Dune [[read'.length;
    const item = suggest('link', 'read', sources).find(found => found.title === 'reading');
    assert.deepEqual(accept(text, detectTrigger(text.slice(0, caret)), caret, item), { text: 'Dune [[reading]] and more', caret: 'Dune [[reading]]'.length });
});

test('accept Create page for [[ writes the query as the title', () => {
    assert.deepEqual(choose('link', 'see [[new idea', 'new idea', 'new idea'), { text: 'see [[new idea]]', caret: 16 });
});

test('accept for # writes #title when the title is a single tag, #[[title]] when it is not', () => {
    assert.deepEqual(choose('tag', 'x #read', 'read', 'reading/books'), { text: 'x #reading/books', caret: 16 });
    assert.deepEqual(accept('x #wk', detectTrigger('x #wk'), 5, { title: 'weekly review' }), { text: 'x #[[weekly review]]', caret: 20 });
    assert.deepEqual(accept('#a', detectTrigger('#a'), 2, { title: '2026 plan' }), { text: '#[[2026 plan]]', caret: 14 });
});

test('accept for # keeps what follows the caret', () => {
    assert.deepEqual(accept('#id and more', detectTrigger('#id'), 3, { title: 'idea' }), { text: '#idea and more', caret: 5 });
});

test('bracketEdit closes [[ with ]] and leaves the caret between', () => {
    assert.deepEqual(bracketEdit('Dune [[', 7, '['), { text: 'Dune [[]]', caret: 7 });
    assert.deepEqual(bracketEdit('[[ tail', 2, '['), { text: '[[]] tail', caret: 2 });
});

test('bracketEdit does not close a single [, an existing pair, or [[[', () => {
    assert.equal(bracketEdit('Dune [', 6, '['), null);
    assert.equal(bracketEdit('[[]]', 2, '['), null);
    assert.equal(bracketEdit('[[[', 3, '['), null);
});

test('bracketEdit does nothing for text that was not typed one character at a time', () => {
    assert.equal(bracketEdit('[[', 2, null), null);
    assert.equal(bracketEdit('[[', 2, '[['), null);
});

test('bracketEdit types over the auto-closed ]] instead of doubling it', () => {
    assert.deepEqual(bracketEdit('[[reading]]]', 11, ']'), { text: '[[reading]]', caret: 11 });
    assert.deepEqual(bracketEdit('[[reading]]]', 10, ']'), { text: '[[reading]]', caret: 10 });
});

test('bracketEdit lets a ] that closes nothing stand', () => {
    assert.equal(bracketEdit('a]]', 2, ']'), null);
    assert.equal(bracketEdit('[[a]]]]', 6, ']'), null);
    assert.equal(bracketEdit('[[reading]]', 11, ']'), null);
});

test('detectTrigger opens page search for the text after "/move ", spaces included', () => {
    assert.deepEqual(detectTrigger('/move '), { mode: 'move', start: 0, query: '' });
    assert.deepEqual(detectTrigger('buy milk /move reading/bo'), { mode: 'move', start: 9, query: 'reading/bo' });
    assert.deepEqual(detectTrigger('/move weekly rev'), { mode: 'move', start: 0, query: 'weekly rev' });
    assert.equal(detectTrigger('/move').mode, 'actions');
    assert.equal(detectTrigger('a/move x'), null);
});

test('suggest for /move lists matching pages and Create page, and nothing for an empty query', () => {
    assert.deepEqual(labels('move', 'read'), ['reading/books', 'reading', "Create page 'read'"]);
    assert.deepEqual(suggest('move', '', sources), []);
});

test('accepting the /move action keeps the popup going: it writes "/move " and asks for a page', () => {
    const item = suggest('actions', 'mov').find(alias => alias.name === 'move');
    assert.deepEqual(accept('buy milk /mov', detectTrigger('buy milk /mov'), 13, item), { text: 'buy milk /move ', caret: 15, continues: true });
});

test('accepting a page for /move removes the /move text and names the page to move to', () => {
    assert.deepEqual(choose('move', 'buy milk /move read', 'read', 'reading/books'), { text: 'buy milk', caret: 8, move: 'reading/books' });
    assert.deepEqual(choose('move', '/move new idea', 'new idea', 'new idea'), { text: '', caret: 0, move: 'new idea' });
});

test('detectTrigger opens habit mode for "= " at the start of the block, after an optional priority star', () => {
    assert.deepEqual(detectTrigger('= wa'), { mode: 'habits', start: 0, query: 'wa' });
    assert.deepEqual(detectTrigger('= '), { mode: 'habits', start: 0, query: '' });
    assert.deepEqual(detectTrigger('* = wa'), { mode: 'habits', start: 2, query: 'wa' });
    assert.equal(detectTrigger('='), null);
    assert.equal(detectTrigger('= water 2'), null);
    assert.equal(detectTrigger('a = '), null);
    assert.equal(detectTrigger('first\n= '), null);
});

test('suggest in habit mode ranks prefix matches first, ignores case and skips names with spaces', () => {
    const sources = { habits: () => ['walk', 'water', 'stairwell', 'two words'] };
    assert.deepEqual(suggest('habits', '', sources).map(item => item.name), ['stairwell', 'walk', 'water']);
    assert.deepEqual(suggest('habits', 'w', sources).map(item => item.name), ['walk', 'water', 'stairwell']);
    assert.deepEqual(suggest('habits', 'walk', { habits: () => ['walk', 'walking'] }), []);
    assert.deepEqual(suggest('habits', 'WA', sources).map(item => item.name), ['walk', 'water']);
    assert.deepEqual(suggest('habits', 'ter', sources).map(item => item.name), ['water']);
    assert.deepEqual(suggest('habits', 'well', sources).map(item => item.name), ['stairwell']);
    assert.deepEqual(suggest('habits', 'x', sources), []);
    assert.deepEqual(suggest('habits', ''), []);
});

test('accept in habit mode writes "= <habit> " and puts the caret after it', () => {
    const text = '= wa';
    assert.deepEqual(accept(text, detectTrigger(text), text.length, { name: 'water' }), { text: '= water ', caret: 8 });
    const starred = '* = wa';
    assert.deepEqual(accept(starred, detectTrigger(starred), starred.length, { name: 'water' }), { text: '* = water ', caret: 10 });
});

test('accepting /habit makes the block a habit entry and carries on typing', () => {
    assert.deepEqual(run('/hab', 'habit'), { text: '= ', caret: 2, continues: true });
    assert.deepEqual(run('* /habit', 'habit'), { text: '* = ', caret: 4, continues: true });
});

test('detectTrigger does not treat /pomo or /med inside prose as a timer command', () => {
    assert.equal(detectTrigger('foo /pomo bar'), null);
    assert.equal(detectTrigger('foo /med 10'), null);
    assert.equal(detectTrigger('. /pomo 20'), null);
});
