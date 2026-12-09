import { validate } from './records.js';

let opened;

function open() {
    if (opened) return opened;
    const attempt = new Promise((resolve, reject) => {
        const request = indexedDB.open('mindfullog', 1);
        request.onupgradeneeded = () => {
            const db = request.result;
            db.createObjectStore('records', { keyPath: 'id' }).createIndex('type', 'type');
            const meta = db.createObjectStore('meta');
            const bytes = crypto.getRandomValues(new Uint8Array(16));
            meta.put(Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join(''), 'deviceId');
        };
        request.onsuccess = () => {
            const db = request.result;
            // Let another tab upgrade the schema instead of blocking it.
            db.onversionchange = () => {
                db.close();
                if (opened === attempt) opened = undefined;
            };
            navigator.storage?.persist?.();
            resolve(db);
        };
        request.onerror = () => reject(request.error);
    });
    opened = attempt;
    attempt.catch(() => {
        if (opened === attempt) opened = undefined;
    });
    return attempt;
}

function wrap(request) {
    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function store(name, mode = 'readonly') {
    const db = await open();
    return db.transaction(name, mode).objectStore(name);
}

// Resolves when the transaction commits, not when the request succeeds: only a commit is durable.
async function write(name, put) {
    const db = await open();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(name, 'readwrite');
        transaction.oncomplete = () => resolve();
        transaction.onerror = event => reject(event.target.error);
        transaction.onabort = () => reject(transaction.error ?? new DOMException('Transaction aborted', 'AbortError'));
        put(transaction.objectStore(name));
    });
}

export async function putRecord(record) {
    validate(record);
    const { id, type, hlc, base, deleted, data } = record;
    return write('records', records => records.put({ id, type, hlc, base, deleted, data }));
}

export async function getRecord(id) {
    return wrap((await store('records')).get(id));
}

export async function getMeta(key) {
    return wrap((await store('meta')).get(key));
}

export async function setMeta(key, value) {
    return write('meta', meta => meta.put(value, key));
}

export function getDeviceId() {
    return getMeta('deviceId');
}

export async function allRecords(type) {
    const records = await store('records');
    return wrap(type === undefined ? records.getAll() : records.index('type').getAll(type));
}

// Titles of journal pages before the given date that have at least one live block.
export async function journalTitlesBefore(title) {
    const [pages, blocks] = await Promise.all([allRecords('page'), allRecords('block')]);
    const filled = new Set(blocks.filter(block => !block.deleted).map(block => block.data.pageId));
    return pages
        .filter(page => !page.deleted && page.data.kind === 'journal' && page.data.title < title && filled.has(page.id))
        .map(page => page.data.title);
}

export async function blocksOfPage(pageId) {
    const blocks = await allRecords('block');
    return blocks.filter(block => !block.deleted && block.data.pageId === pageId);
}

// Writes every record in one transaction: either all of them are stored or none is.
export async function putRecords(records) {
    records.forEach(validate);
    return write('records', store => records.forEach(record => store.put(record)));
}
