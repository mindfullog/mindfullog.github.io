import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockEditor } from '../src/block-editor.js';

const textarea = key => ({
    value: '',
    style: {},
    scrollHeight: 0,
    focus() {},
    setSelectionRange() {},
    closest: () => ({ dataset: { key } }),
});

function editorWithoutTextarea() {
    const synced = [];
    const editor = blockEditor();
    Object.assign(editor, {
        entry: () => ({}),
        flush() {},
        setFocus() {},
        syncCompletion: element => synced.push(element),
        $root: { querySelector: () => null },
    });
    return { editor, synced };
}

test('a prefilled block opens its completion when its own textarea is inserted, not another one', () => {
    const { editor, synced } = editorWithoutTextarea();
    editor.prefill('a', '/pomo ');
    editor.editorReady(textarea('b'));
    assert.deepEqual(synced, []);
    const mine = textarea('a');
    editor.editorReady(mine);
    assert.deepEqual(synced, [mine]);
    editor.editorReady(textarea('a'));
    assert.equal(synced.length, 1);
});
