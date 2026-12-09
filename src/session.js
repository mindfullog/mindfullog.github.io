import { createClock, compare } from './hlc.js';
import { putRecord, getDeviceId } from './store.js';
import { createHistory, change } from './undo.js';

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

export function remember(record) {
    latest.set(record.id, record);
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

// Returns save(record): it writes in the background, because the editor does not await writes, and reports whether
// any write is failing through onChange(failing).
export function writer(onChange) {
    const failed = new Set();
    return record => {
        putRecord(record)
            .then(() => failed.delete(record.id), () => failed.add(record.id))
            .then(() => onChange(failed.size > 0));
    };
}

// Every edit to a block record goes through here: it is saved and put on the undo stack as one step.
// changes is a list of [before, after] versions; group lets a run of typing in one block merge into a single step.
export function commit(save, changes, group = null) {
    if (changes.length === 0) return;
    changes.forEach(([, after]) => {
        remember(after);
        save(after);
    });
    history.push(changes.map(([before, after]) => change(before, after)), { group });
}

// Shows records on every screen but `except`, without moving focus: how an edit made on one screen reaches the others.
export function sync(records, except) {
    [...pages].filter(handle => handle !== except).forEach(handle => handle.show(records));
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
