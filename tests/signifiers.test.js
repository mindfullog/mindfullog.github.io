import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, withSignifier, togglePriority, toggleTask, holdsOnlySignifier } from '../src/signifiers.js';

test('toggleTask flips an open task to done and back, keeping priority, rest and later lines', () => {
    assert.equal(toggleTask('. buy milk'), 'x buy milk');
    assert.equal(toggleTask('x buy milk'), '. buy milk');
    assert.equal(toggleTask('* . call bank'), '* x call bank');
    assert.equal(toggleTask('* x call bank'), '* . call bank');
    assert.equal(toggleTask('. buy\n. more'), 'x buy\n. more');
    assert.equal(toggleTask('. '), 'x ');
});

test('holdsOnlySignifier is true for a signifier with nothing after it, with or without priority', () => {
    for (const text of ['. ', 'x ', 'o ', '> ', '* . ', '* o ']) assert.equal(holdsOnlySignifier(text), true, text);
});

test('holdsOnlySignifier is false for text, notes, an empty block and a signifier with later lines', () => {
    for (const text of ['', '- ', '* ', '. a', 'note', '. \nmore', '* . a']) assert.equal(holdsOnlySignifier(text), false, text);
});

test('toggleTask is null for anything that is not an open or done task', () => {
    for (const text of ['', 'a note', '- . not a task', '* a priority note', 'o party', '> moved', '! idea', '~ dropped', 'x']) {
        assert.equal(toggleTask(text), null, text);
    }
});

test('parse reads each signifier and the rest of the line', () => {
    for (const sig of ['.', 'x', '>', '~', 'o', '!']) {
        assert.deepEqual(parse(`${sig} buy milk`), { signifier: sig, priority: false, rest: 'buy milk' });
    }
});

test('text without a signifier is a note', () => {
    assert.deepEqual(parse('just a thought'), { signifier: '-', priority: false, rest: 'just a thought' });
    assert.deepEqual(parse(''), { signifier: '-', priority: false, rest: '' });
});

test('a leading "- " is a note and forces what follows to stay text', () => {
    assert.deepEqual(parse('- a note'), { signifier: '-', priority: false, rest: 'a note' });
    assert.deepEqual(parse('- o well'), { signifier: '-', priority: false, rest: 'o well' });
    assert.deepEqual(parse('- - o'), { signifier: '-', priority: false, rest: '- o' });
});

test('a signifier needs a following space and must be the first character', () => {
    for (const text of ['.buy', 'xylophone', 'o', '.', '>', '-', ' . buy', 'a . b', '.\tbuy']) {
        assert.deepEqual(parse(text), { signifier: '-', priority: false, rest: text }, text);
    }
});

test('a signifier with nothing after the space is still that signifier', () => {
    assert.deepEqual(parse('. '), { signifier: '.', priority: false, rest: '' });
});

test('* before a signifier is priority', () => {
    assert.deepEqual(parse('* . call bank'), { signifier: '.', priority: true, rest: 'call bank' });
    assert.deepEqual(parse('* o dinner'), { signifier: 'o', priority: true, rest: 'dinner' });
    assert.deepEqual(parse('* - o well'), { signifier: '-', priority: true, rest: 'o well' });
});

test('* with no signifier after it is a priority note', () => {
    assert.deepEqual(parse('* call bank'), { signifier: '-', priority: true, rest: 'call bank' });
    assert.deepEqual(parse('* '), { signifier: '-', priority: true, rest: '' });
    assert.deepEqual(parse('* xylophone'), { signifier: '-', priority: true, rest: 'xylophone' });
});

test('* without a following space is not priority', () => {
    assert.deepEqual(parse('*bold* text'), { signifier: '-', priority: false, rest: '*bold* text' });
    assert.deepEqual(parse('**bold**'), { signifier: '-', priority: false, rest: '**bold**' });
});

test('only the first line is parsed; later lines belong to the rest', () => {
    assert.deepEqual(parse('. buy milk\n. not a task'), { signifier: '.', priority: false, rest: 'buy milk\n. not a task' });
    assert.deepEqual(parse('hello\n. world'), { signifier: '-', priority: false, rest: 'hello\n. world' });
    assert.deepEqual(parse('.\nbuy'), { signifier: '-', priority: false, rest: '.\nbuy' });
});

test('withSignifier swaps the signifier and keeps priority and rest', () => {
    assert.equal(withSignifier('. buy milk', 'x'), 'x buy milk');
    assert.equal(withSignifier('x buy milk', '.'), '. buy milk');
    assert.equal(withSignifier('* . call bank', 'x'), '* x call bank');
    assert.equal(withSignifier('. buy\nmore', '>'), '> buy\nmore');
    assert.equal(withSignifier('buy milk', '.'), '. buy milk');
    assert.equal(withSignifier('* buy milk', '.'), '* . buy milk');
    assert.equal(withSignifier('. ', 'x'), 'x ');
    assert.equal(withSignifier('', '.'), '. ');
});

test('withSignifier to a note drops the signifier, and keeps "- " only where the text would otherwise change meaning', () => {
    assert.equal(withSignifier('. buy milk', '-'), 'buy milk');
    assert.equal(withSignifier('* . buy milk', '-'), '* buy milk');
    assert.equal(withSignifier('. o well', '-'), '- o well');
    assert.equal(withSignifier('. * star', '-'), '- * star');
    assert.equal(withSignifier('* . o well', '-'), '* - o well');
    assert.equal(withSignifier('. ', '-'), '');
    assert.equal(withSignifier('- o well', '-'), '- o well');
});

test('withSignifier output parses back to the requested signifier with the same priority and rest', () => {
    const texts = ['', 'plain', '. buy milk', '* . call bank', '- o well', '* - o well', 'x done\nsecond line', '* ', '~ gone', '. * star'];
    for (const text of texts) {
        for (const sig of ['-', '.', 'x', '>', '~', 'o', '!']) {
            const before = parse(text);
            assert.deepEqual(parse(withSignifier(text, sig)), { signifier: sig, priority: before.priority, rest: before.rest }, `${JSON.stringify(text)} -> ${sig}`);
        }
    }
});

test('togglePriority adds the star to any block and removes it again', () => {
    assert.equal(togglePriority('. call bank'), '* . call bank');
    assert.equal(togglePriority('* . call bank'), '. call bank');
    assert.equal(togglePriority('plain'), '* plain');
    assert.equal(togglePriority('* plain'), 'plain');
    assert.equal(togglePriority('* - o well'), '- o well');
    assert.equal(togglePriority(''), '* ');
    assert.equal(togglePriority('* '), '');
});

test('togglePriority changes only the priority', () => {
    for (const text of ['', 'plain', '. buy milk', '* . call bank', '- o well', 'x done\nsecond line', '* ']) {
        const before = parse(text);
        assert.deepEqual(parse(togglePriority(text)), { ...before, priority: !before.priority }, JSON.stringify(text));
    }
});
