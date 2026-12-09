import { deleteRecord } from './records.js';

// A change is one record seen before and after an edit. null means "not there": never created, or deleted.
const snapshot = record => (record && !record.deleted ? record.data : null);

export function change(before, after) {
    return { id: (after ?? before).id, before: snapshot(before), after: snapshot(after) };
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// The fields of `to` that differ from `from`: restoring only these leaves later edits to other fields alone.
function patch(from, to) {
    return Object.fromEntries(Object.entries(to).filter(([key, value]) => !same(value, from[key])));
}

// The record that takes a block from `from` to `to`, as a new version of `current`, or null when nothing needs writing.
function restore(current, from, to, tick) {
    if (!current) return null;
    if (to === null) return current.deleted ? null : deleteRecord(current, tick());
    if (current.deleted) {
        // Only a step that itself takes the block from "not there" to "there" may bring it back; an edit made while it
        // existed must not resurrect a block that something recorded after it deleted.
        return from === null ? { ...current, hlc: tick(), base: current.hlc, deleted: false, data: to } : null;
    }
    const fields = patch(from ?? {}, to);
    // Fields the edit removed, such as a `dateOverride` cleared by a new date phrase.
    const dropped = Object.keys(from ?? {}).filter(key => !(key in to));
    if (Object.keys(fields).length === 0 && dropped.length === 0 && from !== null) return null;
    const data = { ...current.data, ...fields };
    dropped.forEach(key => delete data[key]);
    return { ...current, hlc: tick(), base: current.hlc, data };
}

function apply(step, direction, lookup, tick) {
    const [from, to] = direction === 'undo' ? ['after', 'before'] : ['before', 'after'];
    return step.changes
        .map(item => restore(lookup(item.id), item[from], item[to], tick))
        .filter(Boolean);
}

export function createHistory({ pause = 1000 } = {}) {
    const undone = [];
    const done = [];
    let sealed = false;

    function step(from, to, direction, lookup, tick) {
        while (from.length > 0) {
            const taken = from.pop();
            const written = apply(taken, direction, lookup, tick);
            to.push(taken);
            if (written.length > 0) return written;
        }
        return null;
    }

    return {
        // `group` names a run that may merge into the previous step (typing in one block) as long as it keeps going. `fold`
        // takes over the previous step of the group whatever the pause: it then runs from the `before` of these changes,
        // for an edit that replaces what the typing began (`/move` text that is removed again).
        push(changes, { group = null, fold = false, now = Date.now() } = {}) {
            undone.length = 0;
            const top = done[done.length - 1];
            if (top && !sealed && group !== null && top.group === group && (fold || now - top.at < pause)) {
                for (const item of changes) {
                    const earlier = top.changes.find(other => other.id === item.id);
                    if (earlier) {
                        earlier.after = item.after;
                        if (fold) earlier.before = item.before;
                    }
                    else top.changes.push(item);
                }
                top.at = now;
            } else {
                done.push({ changes: changes.map(item => ({ ...item })), group, at: now });
            }
            sealed = false;
        },

        seal() {
            sealed = true;
        },

        undo(lookup, tick) {
            sealed = true;
            return step(done, undone, 'undo', lookup, tick);
        },

        redo(lookup, tick) {
            sealed = true;
            return step(undone, done, 'redo', lookup, tick);
        },
    };
}
