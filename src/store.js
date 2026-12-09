import { validate } from './records.js';

let opened;

function open() {
    opened ??= new Promise((resolve, reject) => {
        const request = indexedDB.open('mindfullog', 1);
        request.onupgradeneeded = () => {
            const db = request.result;
            db.createObjectStore('records', { keyPath: 'id' }).createIndex('type', 'type');
            const meta = db.createObjectStore('meta');
            const bytes = crypto.getRandomValues(new Uint8Array(16));
            meta.put(Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join(''), 'deviceId');
        };
        request.onsuccess = () => {
            navigator.storage?.persist?.();
            resolve(request.result);
        };
        request.onerror = () => reject(request.error);
    });
    return opened;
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

export async function putRecord(record) {
    validate(record);
    const { id, type, hlc, base, deleted, data } = record;
    await wrap((await store('records', 'readwrite')).put({ id, type, hlc, base, deleted, data }));
}

export async function getRecord(id) {
    return wrap((await store('records')).get(id));
}

export async function getMeta(key) {
    return wrap((await store('meta')).get(key));
}

export async function setMeta(key, value) {
    await wrap((await store('meta', 'readwrite')).put(value, key));
}

export function getDeviceId() {
    return getMeta('deviceId');
}

export async function allRecords(type) {
    const records = await store('records');
    return wrap(type === undefined ? records.getAll() : records.index('type').getAll(type));
}

export async function blocksOfPage(pageId) {
    const blocks = await allRecords('block');
    return blocks.filter(block => !block.deleted && block.data.pageId === pageId);
}
