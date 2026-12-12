import { parse } from './hlc.js';
import { datePhrase } from './dates.js';

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function ulid(now = Date.now(), random = Math.random) {
    let time = '';
    for (let t = now, i = 0; i < 10; i++, t = Math.floor(t / 32)) {
        time = CROCKFORD[t % 32] + time;
    }
    let rand = '';
    for (let i = 0; i < 16; i++) rand += CROCKFORD[Math.floor(random() * 32)];
    return time + rand;
}

export function normaliseTitle(title) {
    return title.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function pageId(title) {
    return 'page:' + normaliseTitle(title);
}

// SPEC §7.2: the kind of a page follows from its title.
export function pageKind(title) {
    const normal = normaliseTitle(title);
    if (/^\d{4}-\d{2}-\d{2}$/.test(normal)) {
        const [year, month, day] = normal.split('-').map(Number);
        return journalTitle(new Date(year, month - 1, day)) === normal ? 'journal' : 'named';
    }
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(normal)) return 'month';
    if (/^future\/\d{4}$/.test(normal)) return 'future';
    return 'named';
}

export function newPage({ title, kind, createdAt }, hlc) {
    return { id: pageId(title), type: 'page', hlc, base: null, deleted: false, data: { title, kind, createdAt } };
}

export function newBlock({ id, pageId, parentId, order, text, createdAt }, hlc) {
    return {
        id: id ?? ulid(parse(hlc).wallMs),
        type: 'block',
        hlc,
        base: null,
        deleted: false,
        data: { pageId, parentId, order, text, createdAt },
    };
}

// A new text with another date (a changed time does not count) drops the block's `dateOverride`, which was a correction of the old phrase.
export function editRecord(record, dataPatch, hlc) {
    const data = { ...record.data, ...dataPatch };
    if ('dateOverride' in record.data && !('dateOverride' in dataPatch) && dataPatch.text !== undefined) {
        const { createdAt } = record.data;
        if (datePhrase(record.data.text, createdAt) !== datePhrase(dataPatch.text, createdAt)) delete data.dateOverride;
    }
    return { ...record, hlc, base: record.hlc, data };
}

export function deleteRecord(record, hlc) {
    return { ...record, hlc, base: record.hlc, deleted: true, data: {} };
}

const TYPES = ['block', 'page', 'routine-check', 'device', 'favourite'];
const PAGE_KINDS = ['journal', 'month', 'future', 'named'];

function assert(ok, message) {
    if (!ok) throw new Error(`invalid record: ${message}`);
}

function isHlc(value) {
    return typeof value === 'string' && /^\d{13}-\d{4}-.+$/.test(value);
}

function isString(value) {
    return typeof value === 'string' && value !== '';
}

export function validate(record) {
    assert(record !== null && typeof record === 'object', 'not an object');
    assert(isString(record.id), 'id');
    assert(TYPES.includes(record.type), 'type');
    assert(isHlc(record.hlc), 'hlc');
    assert(record.base === null || isHlc(record.base), 'base');
    assert(typeof record.deleted === 'boolean', 'deleted');
    const { data } = record;
    assert(data !== null && typeof data === 'object' && !Array.isArray(data), 'data');
    if (record.deleted) {
        assert(Object.keys(data).length === 0, 'tombstone data must be empty');
    } else if (record.type === 'page') {
        assert(isString(data.title), 'page.title');
        assert(PAGE_KINDS.includes(data.kind), 'page.kind');
        assert(isString(data.createdAt), 'page.createdAt');
    } else if (record.type === 'block') {
        assert(isString(data.pageId), 'block.pageId');
        assert(data.parentId === null || isString(data.parentId), 'block.parentId');
        assert(isString(data.order), 'block.order');
        assert(typeof data.text === 'string', 'block.text');
        assert(isString(data.createdAt), 'block.createdAt');
    } else if (record.type === 'favourite') {
        assert(isString(data.pageId), 'favourite.pageId');
        assert(isString(data.at), 'favourite.at');
    } else if (record.type === 'routine-check') {
        assert(isString(data.blockId), 'routine-check.blockId');
        assert(typeof data.date === 'string' && pageKind(data.date) === 'journal', 'routine-check.date');
    }
    return record;
}

const DIGITS = 'abcdefghijklmnopqrstuvwxyz';

// Orders are fractions 0.d1d2... over DIGITS, with 'a' as zero. A key never ends in
// 'a', so a string can always be found below any key. Ties break on string order.
function midpoint(a, b) {
    if (b !== null) {
        let n = 0;
        while ((a[n] ?? 'a') === b[n]) n++;
        if (n > 0) return b.slice(0, n) + midpoint(a.slice(n), b.slice(n));
    }
    const lo = a === '' ? 0 : DIGITS.indexOf(a[0]);
    const hi = b === null ? DIGITS.length : DIGITS.indexOf(b[0]);
    if (hi - lo > 1) return DIGITS[Math.round((lo + hi) / 2)];
    if (b !== null && b.length > 1) return b[0];
    return DIGITS[lo] + midpoint(a.slice(1), null);
}

export function orderBetween(a, b) {
    const valid = (key) => key === null || /^[a-z]*[b-z]$/.test(key);
    if (!valid(a) || !valid(b)) throw new Error('invalid order key');
    if (a !== null && b !== null && a >= b) throw new Error('orderBetween: a must sort before b');
    return midpoint(a ?? '', b);
}

export function journalTitle(date) {
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${mm}-${dd}`;
}
