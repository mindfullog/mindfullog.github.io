import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dropZone } from '../src/drag.js';

const row = { top: 100, height: 32, textLeft: 60 };

test('dropZone is before in the upper half of a row and after in the lower half', () => {
    assert.equal(dropZone(row, 70, 105), 'before');
    assert.equal(dropZone(row, 70, 117), 'after');
    assert.equal(dropZone(row, 70, 125), 'after');
});

test('dropZone is child once the pointer is far enough right of the text start, in either half', () => {
    assert.equal(dropZone(row, 100, 105), 'child');
    assert.equal(dropZone(row, 100, 125), 'child');
    assert.equal(dropZone(row, 80, 105), 'before');
});
