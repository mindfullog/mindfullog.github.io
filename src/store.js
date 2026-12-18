import { validate } from './records.js';
import { encryptRecord, decryptRecord, encryptValue, decryptValue } from './crypto.js';

let opened;
let dek;
let deleted = false;

function open() {
    if (deleted) return Promise.reject(new Error('The database was deleted'));
    if (opened) return opened;
    const attempt = new Promise((resolve, reject) => {
        const request = indexedDB.open('mindfullog', 3);
        request.onupgradeneeded = event => {
            const db = request.result;
            if (event.oldVersion < 1) {
                db.createObjectStore('records', { keyPath: 'id' }).createIndex('type', 'type');
                const meta = db.createObjectStore('meta');
                const bytes = crypto.getRandomValues(new Uint8Array(16));
                meta.put(Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join(''), 'deviceId');
            }
            if (event.oldVersion < 2) {
                db.createObjectStore('vault');
                db.createObjectStore('session');
            }
            if (event.oldVersion < 3) {
                db.createObjectStore('account');
            }
        };
        request.onsuccess = () => {
            const db = request.result;
            // Let another tab upgrade the schema instead of blocking it.
            db.onversionchange = event => {
                // Another tab deleted the database (a wipe): nothing in this tab may recreate it.
                if (event.newVersion === null) deleted = true;
                db.close();
                dek = undefined;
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
async function write(name, put, created = () => {}) {
    const db = await open();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(name, 'readwrite');
        created();
        transaction.oncomplete = () => resolve();
        transaction.onerror = event => reject(event.target.error);
        transaction.onabort = () => reject(transaction.error ?? new DOMException('Transaction aborted', 'AbortError'));
        put(transaction.objectStore(name));
    });
}

// The DEK of the open session (SPEC §5.2). Without one the node is locked and records can't be read or written.
async function key() {
    if (!dek) {
        const session = await getFixed('session');
        if (!session) throw new Error('Locked');
        dek = session.dek;
    }
    return dek;
}

export async function sealValue(bytes) {
    return encryptValue(await key(), bytes);
}

export async function openValue(sealed) {
    return decryptValue(await key(), sealed);
}

// At rest a record is { id, type, hlc, iv, ct }; only id, type and hlc stay in plaintext (SPEC §4.3).
async function seal(record, withKey) {
    validate(record);
    const { id, type, hlc } = record;
    return { id, type, hlc, ...await encryptRecord(withKey ?? await key(), record) };
}

async function unseal(row) {
    if (!row?.ct) return row;
    const { id, type, hlc } = row;
    return { id, type, hlc, ...await decryptRecord(await key(), row) };
}

// Encryption is async, so a write's transaction would start after a read issued just after it. Reads wait until every
// record write already under way has created its transaction; IndexedDB then runs them in order.
const writing = new Set();

// Called with the ids of every record write that committed, unless the caller passed { silent: true }.
let writeHook = () => {};

export function onWrite(hook) {
    writeHook = hook;
}

export function notifyWritten(ids) {
    writeHook(ids);
}

async function writeRecords(records, { silent } = {}) {
    let created;
    const gate = new Promise(resolve => { created = () => { writing.delete(gate); resolve(); }; });
    writing.add(gate);
    try {
        const sealed = await Promise.all(records.map(record => seal(record)));
        await write('records', store => sealed.forEach(row => store.put(row)), created);
        if (!silent) writeHook(records.map(record => record.id));
    } finally {
        created();
    }
}

const written = () => Promise.all(writing);

export function putRecord(record, options) {
    return writeRecords([record], options);
}

export async function getRecord(id) {
    await written();
    return unseal(await wrap((await store('records')).get(id)));
}

// The fixed-key stores `vault`, `session` and `account`. Writing undefined deletes the value.
export async function getFixed(name) {
    return wrap((await store(name)).get(name));
}

export async function setFixed(name, value) {
    if (name === 'session') dek = value?.dek;
    return write(name, fixed => value === undefined ? fixed.delete(name) : fixed.put(value, name));
}

function transact(names, run) {
    return open().then(db => new Promise((resolve, reject) => {
        const transaction = db.transaction(names, 'readwrite');
        let result;
        transaction.oncomplete = () => resolve(result);
        transaction.onerror = event => reject(event.target.error);
        transaction.onabort = () => reject(transaction.error ?? new DOMException('Transaction aborted', 'AbortError'));
        run(transaction, value => { result = value; });
    }));
}

// First passphrase: stores the vault and the session and encrypts every plaintext record, all in one transaction.
// Resolves false, writing nothing, when a vault already exists (another tab finished setup first): a second DEK would
// make every record already sealed unreadable.
export async function createVault(vault, session) {
    if (await getFixed('vault')) return false;
    const rows = await wrap((await store('records')).getAll());
    const sealed = await Promise.all(rows.map(row => row.ct ? row : seal(row, session.dek)));
    const created = await transact(['vault', 'session', 'records'], (transaction, done) => {
        transaction.objectStore('vault').get('vault').onsuccess = event => {
            if (event.target.result) return done(false);
            transaction.objectStore('vault').put(vault, 'vault');
            transaction.objectStore('session').put(session, 'session');
            const records = transaction.objectStore('records');
            sealed.forEach(row => records.put(row));
            done(true);
        };
    });
    if (created) dek = session.dek;
    return created;
}

// Moves the session's lastActive to now, in one transaction, unless it is gone or older than `timeout`; an expired
// session is deleted. Resolves whether the session is still open.
export function refreshSession(now, timeout) {
    return transact('session', (transaction, done) => {
        const sessions = transaction.objectStore('session');
        sessions.get('session').onsuccess = event => {
            const session = event.target.result;
            if (session && now - session.lastActive < timeout) {
                sessions.put({ ...session, lastActive: now }, 'session');
                return done(true);
            }
            if (session) sessions.delete('session');
            dek = undefined;
            done(false);
        };
    });
}

// Nothing reopens the database afterwards: the page is reloaded or shows a message.
export async function deleteDatabase() {
    (await open()).close();
    markDeleted();
    return wrap(indexedDB.deleteDatabase('mindfullog'));
}

function markDeleted() {
    deleted = true;
    opened = undefined;
    dek = undefined;
}

// SPEC §6.5 step 5 in the other tabs: closes the connection and makes every later access fail, deleting nothing.
export async function forgetDatabase() {
    const pending = opened;
    markDeleted();
    (await pending?.catch(() => null))?.close();
}

// The device record of a device id, or undefined when there is none or it was deleted.
export async function getDevice(deviceId) {
    const record = await getRecord(`device:${deviceId}`);
    return record?.deleted ? undefined : record;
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
    await written();
    const records = await store('records');
    return Promise.all((await wrap(type === undefined ? records.getAll() : records.index('type').getAll(type))).map(unseal));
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
export function putRecords(records, options) {
    return writeRecords(records, options);
}
