import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, withSignifier, withDate, togglePriority, toggleTask, holdsOnlySignifier, openSubtasks, changesSignifier, completes, findLinks, linkedTitles, linkMarkdown } from '../src/signifiers.js';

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

const block = (id, parentId, text, order = id, deleted = false) => ({ id, hlc: id, deleted, data: { parentId, order, text } });

test('openSubtasks lists open tasks at every depth below a block, in outline order', () => {
    const blocks = [
        block('a', null, '. parent'),
        block('b', 'a', '. child'),
        block('c', 'b', '* . grandchild'),
        block('d', 'a', '. second child'),
    ];
    assert.deepEqual(openSubtasks(blocks, 'a'), ['b', 'c', 'd']);
    assert.deepEqual(openSubtasks(blocks, 'b'), ['c']);
    assert.deepEqual(openSubtasks(blocks, 'c'), []);
});

test('openSubtasks ignores notes, done, cancelled, migrated and event blocks, but looks through them', () => {
    const blocks = [
        block('a', null, '. parent'),
        block('b', 'a', 'a note'),
        block('c', 'a', 'x done'),
        block('d', 'a', '~ dropped'),
        block('e', 'a', '> moved'),
        block('f', 'a', 'o event'),
        block('g', 'b', '. under a note'),
        block('h', 'c', '. under a done task'),
    ];
    assert.deepEqual(openSubtasks(blocks, 'a'), ['g', 'h']);
});

test('openSubtasks ignores deleted blocks and everything under them, and blocks outside the subtree', () => {
    const blocks = [
        block('a', null, '. parent'),
        block('b', 'a', '. gone', 'b', true),
        block('c', 'b', '. under gone'),
        block('d', null, '. sibling'),
        block('e', 'd', '. sibling child'),
    ];
    assert.deepEqual(openSubtasks(blocks, 'a'), []);
    assert.deepEqual(openSubtasks(blocks, 'zzz'), []);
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

test('changesSignifier is true only when the signifier differs, whatever the priority and the rest', () => {
    assert.equal(changesSignifier('. buy', 'x buy'), true);
    assert.equal(changesSignifier('buy', '. buy'), true);
    assert.equal(changesSignifier('- buy', 'buy'), false);
    assert.equal(changesSignifier('. buy', '* . buy'), false);
    assert.equal(changesSignifier('. buy', '. buy more'), false);
});

test('completes is true only when a block that was not done now is', () => {
    assert.equal(completes('. buy', 'x buy'), true);
    assert.equal(completes('note', 'x note'), true);
    assert.equal(completes('x buy', 'x buy more'), false);
    assert.equal(completes('x buy', '. buy'), false);
    assert.equal(completes('. buy', '> buy'), false);
});

test('findLinks reads [[page]], #tag and #[[title with spaces]] with their positions', () => {
    assert.deepEqual(findLinks('Dune [[reading/books]] and #idea and #[[big idea]]'), [
        { title: 'reading/books', start: 5, end: 22 },
        { title: 'idea', start: 27, end: 32 },
        { title: 'big idea', start: 37, end: 50 },
    ]);
});

test('a # starts a tag only at the line start or after whitespace', () => {
    assert.deepEqual(findLinks('#a b#c (#d) x#e\n#f').map(link => link.title), ['a', 'f']);
    assert.deepEqual(findLinks('# heading, #, a # b'), []);
});

test('a tag stops before punctuation and keeps namespaces', () => {
    assert.deepEqual(findLinks('see #idea. then #reading/books, #a-b_c!').map(link => link.title), ['idea', 'reading/books', 'a-b_c']);
});

test('links work inside markdown but not inside code spans', () => {
    assert.deepEqual(findLinks('**[[bold]]** and _#em_ and `[[code]] #tag` and *#star*').map(link => link.title), ['bold']);
    assert.deepEqual(findLinks('**bold** #tag [[ spaced ]]').map(link => link.title), ['tag', 'spaced']);
});

test('empty or unclosed brackets are not links', () => {
    assert.deepEqual(findLinks('[[]] [[ ]] [[open #[[ ]]'), []);
});

test('linkedTitles lists each page once, as first written, however it is spelled', () => {
    assert.deepEqual(linkedTitles('[[Reading/Books]] #reading/books [[reading/ books]] #idea'), ['Reading/Books', 'reading/ books', 'idea']);
});

test('linkMarkdown turns links into markdown links to the page route and leaves the rest', () => {
    assert.equal(linkMarkdown('Dune [[reading/books]] #idea'), 'Dune [\\[\\[reading/books\\]\\]](#/page/reading/books) [#idea](#/page/idea)');
    assert.equal(linkMarkdown('no links here'), 'no links here');
    assert.equal(linkMarkdown('`[[code]]`'), '`[[code]]`');
});

test('< is the schedule signifier', () => {
    assert.deepEqual(parse('< 2027 Mar call bank'), { signifier: '<', priority: false, rest: '2027 Mar call bank' });
    assert.equal(withSignifier('. call bank', '<'), '< call bank');
    assert.equal(withSignifier('< call bank', '.'), '. call bank');
});

test('withDate writes the date after the signifier and priority', () => {
    assert.equal(withDate('< call bank', '2027-03'), '< 2027-03 call bank');
    assert.equal(withDate('* <  call bank', '2027'), '* < 2027 call bank');
    assert.equal(withDate('< ', '2027-03'), '< 2027-03 ');
});
