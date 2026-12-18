import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockEditor } from '../src/block-editor.js';
import { onWrite } from '../src/store.js';
import { newBlock } from '../src/records.js';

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

test('flush defers sync while typing and notifies when pausing or leaving without further edits', async () => {
    const meta = new Map([['deviceId', 'dev']]);
    const makeStore = () => ({
        createIndex: () => ({}),
        get: key => { const req = {}; queueMicrotask(() => { req.result = meta.get(key); req.onsuccess?.(); }); return req; },
        put: (value, key) => { meta.set(key, value); const req = {}; queueMicrotask(() => req.onsuccess?.()); return req; },
    });
    const db = { createObjectStore: makeStore, transaction: () => ({ objectStore: makeStore }), close() {} };
    globalThis.indexedDB = { open: () => { const req = { result: db }; queueMicrotask(() => req.onsuccess?.()); return req; } };

    let tick = 0;
    const hlc = () => `${String(1000 + ++tick).padStart(13, '0')}-0000-dev`;
    const record = newBlock({ id: 'b1', pageId: 'page:p', parentId: null, order: 'm', text: 'a', createdAt: '2026-12-18T10:00:00.000Z' }, hlc());
    let current = record;
    const entry = { key: 'b1', text: 'ab' };
    const persisted = [];
    const editor = blockEditor();
    await editor.adopt([record]);
    Object.assign(editor, {
        $dispatch() {},
        entries: () => [entry],
        recordOf: () => current,
        stored: records => { current = records[0]; },
        persist: (rec, options) => persisted.push({ rec, options }),
    });

    const flushed = [];
    onWrite(ids => flushed.push(ids));
    try {
        editor.flush('b1', { typing: true });
        assert.equal(persisted.length, 1);
        assert.deepEqual(persisted[0].options, { silent: true });
        assert.deepEqual(flushed, []);

        // Leaving/pausing with no further text change flushes sync once.
        editor.flush('b1');
        assert.equal(persisted.length, 1);
        assert.deepEqual(flushed, [['b1']]);

        // A second flush without new typing does not re-notify.
        editor.flush('b1');
        assert.deepEqual(flushed, [['b1']]);

        // Non-typing flush with a text change persists non-silently and does not call flushSync separately.
        entry.text = 'abc';
        editor.flush('b1');
        assert.equal(persisted.length, 2);
        assert.deepEqual(persisted[1].options, { silent: false });
        assert.deepEqual(flushed, [['b1']]);
    } finally {
        onWrite(() => {});
    }
});
