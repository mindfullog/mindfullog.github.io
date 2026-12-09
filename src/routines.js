import { allRecords, putRecord } from './store.js';
import { routinesOn, checkId } from './views.js';
import { deleteRecord } from './records.js';
import * as session from './session.js';

// Today's Routines checklist: a tick writes a `routine-check` record for the day, which syncs; unticking tombstones it.
export function routinesPanel(date) {
    let checks = new Map();
    let clock;

    return {
        items: [],
        saveError: false,

        init() {
            this.load();
        },

        async load() {
            const [blocks, pages, checkRecords] = await Promise.all([allRecords('block'), allRecords('page'), allRecords('routine-check')]);
            clock = await session.getClock([...blocks, ...pages, ...checkRecords]);
            checks = new Map(checkRecords.map(record => [record.id, record]));
            this.items = routinesOn(blocks, pages, checkRecords, date);
        },

        async toggle(item) {
            const id = checkId(item.id, date);
            const old = checks.get(id);
            const record = item.checked
                ? deleteRecord(old, clock.tick())
                : { id, type: 'routine-check', hlc: clock.tick(), base: old?.hlc ?? null, deleted: false, data: { blockId: item.id, date } };
            item.checked = !item.checked;
            try {
                await putRecord(record);
                checks.set(id, record);
                this.saveError = false;
            } catch {
                item.checked = !item.checked;
                this.saveError = true;
            }
        },
    };
}
