import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toolbarEdit } from '../src/phone.js';

test('a signifier button sets the signifier and keeps the caret on the same text', () => {
    assert.deepEqual(toolbarEdit('call bank', 4, '.'), { text: '. call bank', caret: 6 });
    assert.deepEqual(toolbarEdit('. call bank', 6, 'x'), { text: 'x call bank', caret: 6 });
    assert.deepEqual(toolbarEdit('', 0, 'o'), { text: 'o ', caret: 2 });
});

test('the note button removes a signifier', () => {
    assert.deepEqual(toolbarEdit('. call bank', 11, '-'), { text: 'call bank', caret: 9 });
});

test('[[ inserts a closed link with the caret inside', () => {
    assert.deepEqual(toolbarEdit('see ', 4, '[['), { text: 'see [[]]', caret: 6 });
});

test('/ is inserted at the caret, after a space when it follows a word', () => {
    assert.deepEqual(toolbarEdit('', 0, '/'), { text: '/', caret: 1 });
    assert.deepEqual(toolbarEdit('call', 4, '/'), { text: 'call /', caret: 6 });
    assert.deepEqual(toolbarEdit('call ', 5, '/'), { text: 'call /', caret: 6 });
});
