import { test, expect, setUpVault } from './fixtures.js';

const HLC = (n, device = 'dev1') => `${String(1700000000000 + n).padStart(13, '0')}-0000-${device}`;

// Records are encrypted with the session's DEK (slice 12): open the app once to set up the vault.
test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.goto('/src/hlc.js');
    await page.evaluate(() => new Promise(resolve => {
        indexedDB.open('mindfullog').onsuccess = event => {
            const db = event.target.result;
            const transaction = db.transaction('records', 'readwrite');
            transaction.objectStore('records').clear();
            transaction.oncomplete = () => { db.close(); resolve(); };
        };
    }));
});

test('putRecord stores the full envelope and getRecord returns it', async ({ page }) => {
    const record = await page.evaluate(async (hlc) => {
        const store = await import('/src/store.js');
        const page = { id: 'page:2026-12-09', type: 'page', hlc, base: null, deleted: false, data: { title: '2026-12-09', kind: 'journal', createdAt: '2026-12-09' } };
        await store.putRecord(page);
        return store.getRecord(page.id);
    }, HLC(1));
    expect(record).toEqual({
        id: 'page:2026-12-09', type: 'page', hlc: HLC(1), base: null, deleted: false,
        data: { title: '2026-12-09', kind: 'journal', createdAt: '2026-12-09' },
    });
});

test('getRecord returns undefined for an unknown id', async ({ page }) => {
    const record = await page.evaluate(async () => (await import('/src/store.js')).getRecord('nope'));
    expect(record).toBeUndefined();
});

test('putRecord rejects an invalid record and writes nothing', async ({ page }) => {
    const result = await page.evaluate(async (hlc) => {
        const store = await import('/src/store.js');
        const error = await store.putRecord({ id: 'x', type: 'bogus', hlc, base: null, deleted: false, data: {} }).then(() => null, e => e.message);
        return { error, stored: await store.getRecord('x') };
    }, HLC(1));
    expect(result.error).toMatch(/invalid record/);
    expect(result.stored).toBeUndefined();
});

const pageRec = (title, n) => ({ id: `page:${title}`, type: 'page', hlc: HLC(n), base: null, deleted: false, data: { title, kind: 'named', createdAt: '2026-12-09' } });
const blockRec = (id, pageId, order, n) => ({ id, type: 'block', hlc: HLC(n), base: null, deleted: false, data: { pageId, parentId: null, order, text: `text ${id}`, createdAt: '2026-12-09' } });

test('allRecords returns every record, or only those of the given type', async ({ page }) => {
    const result = await page.evaluate(async ([p, b1, b2]) => {
        const store = await import('/src/store.js');
        for (const r of [p, b1, b2]) await store.putRecord(r);
        const ids = records => records.map(r => r.id).sort();
        return { all: ids(await store.allRecords()), blocks: ids(await store.allRecords('block')), pages: ids(await store.allRecords('page')), none: await store.allRecords('device') };
    }, [pageRec('a', 1), blockRec('B1', 'page:a', 'b', 2), blockRec('B2', 'page:a', 'c', 3)]);
    expect(result).toEqual({ all: ['B1', 'B2', 'page:a'], blocks: ['B1', 'B2'], pages: ['page:a'], none: [] });
});

test('blocksOfPage returns only live blocks of that page', async ({ page }) => {
    const ids = await page.evaluate(async (records) => {
        const store = await import('/src/store.js');
        for (const r of records) await store.putRecord(r);
        return (await store.blocksOfPage('page:a')).map(r => r.id).sort();
    }, [
        blockRec('B1', 'page:a', 'b', 1),
        blockRec('B2', 'page:a', 'c', 2),
        blockRec('B3', 'page:other', 'b', 3),
        blockRec('B4', 'page:a', 'd', 4),
        { id: 'B4', type: 'block', hlc: HLC(5), base: HLC(4), deleted: true, data: {} },
    ]);
    expect(ids).toEqual(['B1', 'B2']);
});

test('a deleted record stays in the store as a tombstone', async ({ page }) => {
    const tombstone = { id: 'B1', type: 'block', hlc: HLC(2), base: HLC(1), deleted: true, data: {} };
    const result = await page.evaluate(async ([live, dead]) => {
        const store = await import('/src/store.js');
        await store.putRecord(live);
        await store.putRecord(dead);
        return { got: await store.getRecord(live.id), all: (await store.allRecords()).map(r => r.id), blocks: await store.blocksOfPage('page:a') };
    }, [blockRec('B1', 'page:a', 'b', 1), tombstone]);
    expect(result.got).toEqual(tombstone);
    expect(result.all).toEqual(['B1']);
    expect(result.blocks).toEqual([]);
});

test('meta values round-trip and are undefined when unset', async ({ page }) => {
    const result = await page.evaluate(async () => {
        const store = await import('/src/store.js');
        const before = await store.getMeta('theme');
        await store.setMeta('theme', 'dark');
        await store.setMeta('relays', ['wss://a', 'wss://b']);
        return { before, theme: await store.getMeta('theme'), relays: await store.getMeta('relays') };
    });
    expect(result).toEqual({ before: undefined, theme: 'dark', relays: ['wss://a', 'wss://b'] });
});

test('deviceId is 16 random bytes as hex, kept in meta, and stable across reloads', async ({ page }) => {
    const first = await page.evaluate(async () => {
        const store = await import('/src/store.js');
        return { id: await store.getDeviceId(), inMeta: await store.getMeta('deviceId') };
    });
    expect(first.id).toMatch(/^[0-9a-f]{32}$/);
    expect(first.inMeta).toBe(first.id);
    await page.reload();
    const second = await page.evaluate(async () => (await import('/src/store.js')).getDeviceId());
    expect(second).toBe(first.id);
});

test('journalTitlesBefore returns journal pages before the date that have a live block', async ({ page }) => {
    const journal = (title, n) => ({ ...pageRec(title, n), data: { title, kind: 'journal', createdAt: '2026-12-09' } });
    const titles = await page.evaluate(async (records) => {
        const store = await import('/src/store.js');
        for (const r of records) await store.putRecord(r);
        return (await store.journalTitlesBefore('2026-06-15')).sort();
    }, [
        journal('2026-06-14', 1), blockRec('B1', 'page:2026-06-14', 'b', 2),
        journal('2026-06-13', 3), blockRec('B2', 'page:2026-06-13', 'b', 4), { id: 'B2', type: 'block', hlc: HLC(5), base: HLC(4), deleted: true, data: {} },
        journal('2026-06-12', 6),
        journal('2026-06-15', 7), blockRec('B3', 'page:2026-06-15', 'b', 8),
        journal('2026-06-16', 9), blockRec('B4', 'page:2026-06-16', 'b', 10),
        pageRec('2026-06-11', 11), blockRec('B5', 'page:2026-06-11', 'b', 12),
        journal('2026-06-10', 13), blockRec('B6', 'page:2026-06-10', 'b', 14),
    ]);
    expect(titles).toEqual(['2026-06-10', '2026-06-14']);
});

test('each node gets a different deviceId', async ({ page, browser }) => {
    const mine = await page.evaluate(async () => (await import('/src/store.js')).getDeviceId());
    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await otherPage.goto('/');
    await setUpVault(otherPage);
    const theirs = await otherPage.evaluate(async () => (await import('/src/store.js')).getDeviceId());
    await other.close();
    expect(theirs).not.toBe(mine);
});

test('storage.persist() is requested once per page load', async ({ page }) => {
    await page.addInitScript(() => {
        window.__persistCalls = 0;
        navigator.storage.persist = async () => { window.__persistCalls++; return false; };
    });
    await page.reload();
    const calls = await page.evaluate(async () => {
        const store = await import('/src/store.js');
        await store.getRecord('a');
        await store.getMeta('b');
        await store.putRecord({ id: 'p', type: 'page', hlc: '1700000000001-0000-d', base: null, deleted: false, data: { title: 'p', kind: 'named', createdAt: 'x' } });
        return window.__persistCalls;
    });
    expect(calls).toBe(1);
});

test('putRecord resolves only once the transaction commits, and rejects if it aborts', async ({ page }) => {
    const result = await page.evaluate(async (r) => {
        const store = await import('/src/store.js');
        await store.getMeta('deviceId');
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function (...args) {
            const request = put.apply(this, args);
            request.addEventListener('success', () => this.transaction.abort());
            return request;
        };
        const error = await store.putRecord(r).then(() => null, e => e.name);
        IDBObjectStore.prototype.put = put;
        return { error, stored: await store.getRecord(r.id) };
    }, blockRec('B1', 'page:a', 'b', 1));
    expect(result.error).toBe('AbortError');
    expect(result.stored).toBeUndefined();
});

test('setMeta rejects if its transaction aborts', async ({ page }) => {
    const error = await page.evaluate(async () => {
        const store = await import('/src/store.js');
        await store.getMeta('deviceId');
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function (...args) {
            const request = put.apply(this, args);
            request.addEventListener('success', () => this.transaction.abort());
            return request;
        };
        const error = await store.setMeta('theme', 'dark').then(() => null, e => e.name);
        IDBObjectStore.prototype.put = put;
        return error;
    });
    expect(error).toBe('AbortError');
});

test('a failed open is not cached, so a later call can succeed', async ({ page }) => {
    const result = await page.evaluate(async () => {
        await new Promise((resolve, reject) => {
            const request = indexedDB.open('mindfullog', 4);
            request.onsuccess = () => { request.result.close(); resolve(); };
            request.onerror = () => reject(request.error);
        });
        const store = await import('/src/store.js');
        const first = await store.getRecord('a').then(() => null, e => e.name);
        await new Promise(resolve => { indexedDB.deleteDatabase('mindfullog').onsuccess = resolve; });
        return { first, second: await store.getRecord('a') };
    });
    expect(result).toEqual({ first: 'VersionError', second: undefined });
});

test('a version change from elsewhere closes the connection instead of blocking, and the next call reopens', async ({ page }) => {
    const result = await page.evaluate(async () => {
        const store = await import('/src/store.js');
        await store.getRecord('a');
        const upgraded = await new Promise(resolve => {
            const request = indexedDB.open('mindfullog', 4);
            request.onblocked = () => resolve('blocked');
            request.onsuccess = () => { request.result.close(); resolve('upgraded'); };
        });
        await new Promise(resolve => { indexedDB.deleteDatabase('mindfullog').onsuccess = resolve; });
        return { upgraded, after: await store.getRecord('a') };
    });
    expect(result).toEqual({ upgraded: 'upgraded', after: undefined });
});

test('records survive a reload', async ({ page }) => {
    await page.evaluate(async (r) => (await import('/src/store.js')).putRecord(r), blockRec('B1', 'page:a', 'b', 1));
    await page.reload();
    const record = await page.evaluate(async () => (await import('/src/store.js')).getRecord('B1'));
    expect(record).toEqual(blockRec('B1', 'page:a', 'b', 1));
});
