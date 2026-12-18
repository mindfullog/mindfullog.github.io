import { test } from 'node:test';
import assert from 'node:assert/strict';
import { journalApp } from '../src/app.js';
import { newPage, newBlock } from '../src/records.js';
import { newDek } from '../src/crypto.js';
import { setFixed } from '../src/store.js';

function installBrowserStubs() {
    const stores = { records: new Map(), meta: new Map(), vault: new Map(), session: new Map(), account: new Map() };
    const makeStore = name => ({
        createIndex: () => ({}),
        index: () => ({
            getAll: value => {
                const req = {};
                queueMicrotask(() => {
                    req.result = [...stores[name].values()].filter(row => row.type === value);
                    req.onsuccess?.();
                });
                return req;
            },
        }),
        get: key => {
            const req = {};
            queueMicrotask(() => {
                req.result = stores[name].get(key);
                req.onsuccess?.();
            });
            return req;
        },
        getAll: () => {
            const req = {};
            queueMicrotask(() => {
                req.result = [...stores[name].values()];
                req.onsuccess?.();
            });
            return req;
        },
        put: (value, key) => {
            const k = name === 'records' ? value.id : key;
            stores[name].set(k, value);
            const req = {};
            queueMicrotask(() => req.onsuccess?.());
            return req;
        },
        delete: key => {
            stores[name].delete(key);
            const req = {};
            queueMicrotask(() => req.onsuccess?.());
            return req;
        },
    });
    const db = {
        createObjectStore: name => makeStore(name),
        transaction: () => {
            const tx = {
                objectStore: name => makeStore(name),
                oncomplete: null,
                onerror: null,
                onabort: null,
            };
            queueMicrotask(() => tx.oncomplete?.());
            return tx;
        },
        close() {},
    };
    globalThis.indexedDB = {
        open: () => {
            const req = { result: db };
            queueMicrotask(() => {
                req.onupgradeneeded?.({ oldVersion: 0 });
                req.onsuccess?.();
            });
            return req;
        },
    };
    globalThis.window = { addEventListener() {}, removeEventListener() {} };
    globalThis.document = {
        hidden: false,
        addEventListener() {},
        removeEventListener() {},
        createElement: () => ({ className: '', dataset: {}, hidden: false }),
        body: { append() {} },
    };
    globalThis.location = { hash: '' };
    return stores;
}

async function createApp(blocks) {
    const stores = installBrowserStubs();
    await setFixed('session', { dek: await newDek() });
    const page = newPage({ title: '2026-12-18', kind: 'journal', createdAt: '2026-12-18T10:00:00.000Z' }, '0000000001000-0000-dev');
    stores.records.set(page.id, page);
    for (const block of blocks) stores.records.set(block.id, block);
    const app = journalApp({ title: '2026-12-18', weekday: 'Friday', today: false });
    app.$root = { addEventListener() {}, querySelector: () => null };
    app.$dispatch = () => {};
    app.$nextTick = async () => {};
    await app.init();
    return app;
}

test('siblingRecords handles duplicate sibling order keys safely', async () => {
    const b1 = newBlock({ id: 'b1', pageId: 'page:2026-12-18', parentId: null, order: 'b', text: 'one', createdAt: '2026-12-18T10:00:00.000Z' }, '0000000001001-0000-dev');
    const b2 = newBlock({ id: 'b2', pageId: 'page:2026-12-18', parentId: null, order: 'd', text: 'two', createdAt: '2026-12-18T10:00:01.000Z' }, '0000000001002-0000-dev');
    const b3 = newBlock({ id: 'b3', pageId: 'page:2026-12-18', parentId: null, order: 'd', text: 'three', createdAt: '2026-12-18T10:00:02.000Z' }, '0000000001003-0000-dev');
    const b4 = newBlock({ id: 'b4', pageId: 'page:2026-12-18', parentId: null, order: 'f', text: 'four', createdAt: '2026-12-18T10:00:03.000Z' }, '0000000001004-0000-dev');
    const app = await createApp([b1, b2, b3, b4]);
    try {
        const above = app.siblingRecords('b3', ['a1', 'a2'], 'above').map(([, r]) => r.data.order);
        assert.ok('b' < above[0] && above[0] < above[1] && above[1] < 'd');

        const below = app.siblingRecords('b2', ['z1', 'z2'], 'below').map(([, r]) => r.data.order);
        assert.ok('d' < below[0] && below[0] < below[1] && below[1] < 'f');
    } finally {
        app.destroy();
    }
});

test('show without keepFocused, as undo uses it, replaces the focused block text', async () => {
    const b1 = newBlock({ id: 'b1', pageId: 'page:2026-12-18', parentId: null, order: 'b', text: 'typed', createdAt: '2026-12-18T10:00:00.000Z' }, '0000000001001-0000-dev');
    const app = await createApp([b1]);
    try {
        app.setFocus('b1');
        app.entry('b1').text = 'typed!';
        app.show([{ ...b1, hlc: '0000000002001-0000-dev', data: { ...b1.data, text: 'typed' } }]);
        assert.equal(app.entry('b1').text, 'typed');
    } finally {
        app.destroy();
    }
});

test('show keeps the focused block text intact while updating other blocks', async () => {
    const b1 = newBlock({ id: 'b1', pageId: 'page:2026-12-18', parentId: null, order: 'b', text: 'local typing', createdAt: '2026-12-18T10:00:00.000Z' }, '0000000001001-0000-dev');
    const b2 = newBlock({ id: 'b2', pageId: 'page:2026-12-18', parentId: null, order: 'd', text: 'other', createdAt: '2026-12-18T10:00:01.000Z' }, '0000000001002-0000-dev');
    const app = await createApp([b1, b2]);
    try {
        app.setFocus('b1');
        app.entry('b1').text = 'in progress';
        app.show([
            { ...b1, hlc: '0000000002001-0000-dev2', data: { ...b1.data, text: 'remote text', dateOverride: '2026-12-20' } },
            { ...b2, hlc: '0000000002002-0000-dev2', data: { ...b2.data, text: 'remote other' } },
        ], { keepFocused: true });
        assert.equal(app.entry('b1').text, 'in progress');
        assert.equal(app.entry('b1').dateOverride, '2026-12-20');
        assert.equal(app.entry('b2').text, 'remote other');
    } finally {
        app.destroy();
    }
});
