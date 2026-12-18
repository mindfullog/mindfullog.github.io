import { createClock, compare } from './hlc.js';
import { putRecord, getRecord, getDeviceId, notifyWritten } from './store.js';
import { pageId, pageKind, newPage } from './records.js';
import { createHistory, change } from './undo.js';
import { searchIndex } from './search.js';

// What every screen with the block editor shares. The Journal pages and the Tasks screen edit the same records,
// so they use one clock, one undo stack and one idea of which screen has focus.

// One clock for every screen, so records written on different pages never reuse a timestamp. `known` are records the
// caller has just read: the clock moves past the newest of them.
let sharedClock;
export async function getClock(known = []) {
    sharedClock ??= getDeviceId().then(createClock);
    const clock = await sharedClock;
    if (known.length > 0) clock.receive(known.map(record => record.hlc).reduce((a, b) => (compare(a, b) >= 0 ? a : b)));
    return clock;
}

// The screen that has the focused block: taking focus on another one releases it.
let active = null;

// One undo stack for the session. `latest` holds the newest version of every record written this session, deleted
// ones included, because undo builds its new versions from them.
const history = createHistory();
const latest = new Map();
const pages = new Set();

// A screen registers a handle: release() drops its focus, show(records) displays the records of its own that are
// in the list and returns { target, fallback }, and focusOn(key) puts the caret in a block.
export function register(handle) {
    pages.add(handle);
}

// A screen that is taken down stops receiving records and focus.
export function unregister(handle) {
    pages.delete(handle);
    if (active === handle) active = null;
}

// Pages known to be live, or being made so: a page is checked once per session, the first time a block links it.
const linked = new Set();

export function remember(record) {
    latest.set(record.id, record);
    if (record.type === 'page' && record.deleted) linked.delete(record.id);
}

// SPEC §7.2: writing a block that links a page makes the page live if it is not: a missing record is created and a
// tombstone is written over. It is not an undo step.
export async function ensurePage(title, clock, save) {
    const id = pageId(title);
    if (linked.has(id)) return;
    linked.add(id);
    let found;
    try {
        found = await getRecord(id);
    } catch {
        linked.delete(id);
        return;
    }
    if (found && !found.deleted) return;
    const data = { title, kind: pageKind(title), createdAt: new Date().toISOString() };
    const record = found ? { ...found, hlc: clock.receive(found.hlc), base: found.hlc, deleted: false, data } : newPage(data, clock.tick());
    remember(record);
    save(record);
}

// sameBlock: the block that is taking focus already had it on `handle`. Moving focus ends the run of typing in the undo
// stack. Returns whether focus moved.
export function takeFocus(handle, sameBlock) {
    const moved = active !== handle || !sameBlock;
    if (active && active !== handle) active.release();
    active = handle;
    if (moved) history.seal();
    return moved;
}

// Returns save(record, options): it writes in the background, because the editor does not await writes, and reports whether
// any write is failing through onChange(failing).
export function writer(onChange) {
    const failed = new Set();
    return (record, options) => {
        searchIndex.upsert(record);
        putRecord(record, options)
            .then(() => failed.delete(record.id), () => failed.add(record.id))
            .then(() => onChange(failed.size > 0));
    };
}

// Every edit to a block record goes through here: it is saved and put on the undo stack as one step.
// changes is a list of [before, after] versions; group lets a run of typing in one block merge into a single step.
export function commit(save, changes, group = null, options = {}) {
    if (changes.length === 0) return;
    const silent = Boolean(options.silent);
    changes.forEach(([, after]) => {
        remember(after);
        save(after, { silent });
    });
    history.push(changes.map(([before, after]) => change(before, after)), { group, ...options });
}

export function flushSync(ids) {
    if (ids.length > 0) notifyWritten(ids);
}

// Shows records on every screen but `except`, without moving focus: how an edit made on one screen reaches the others.
export function sync(records, except) {
    [...pages].filter(handle => handle !== except).forEach(handle => handle.show(records, { keepFocused: true }));
}

// Undo and redo write records that may belong to any screen: each shows the ones it owns, and focus goes to a block that
// came back, on the screen that has focus first.
export function travel(direction, clock, save) {
    const records = history[direction](id => latest.get(id), () => clock.tick());
    if (!records) return;
    records.forEach(record => {
        remember(record);
        save(record);
    });
    const shown = [...pages].sort((a, b) => (b === active) - (a === active)).map(handle => ({ handle, ...handle.show(records) }));
    const pick = shown.find(result => result.target) ?? shown.find(result => result.fallback);
    if (pick) pick.handle.focusOn(pick.target ?? pick.fallback);
}
