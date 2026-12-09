import { allRecords, putRecord } from './store.js';
import { parse } from './signifiers.js';
import { recurrenceOf } from './dates.js';
import { readRecurrence } from './recurrence.js';
import { deleteRecord } from './records.js';
import * as session from './session.js';

export const checkId = (blockId, date) => `routine-check:${blockId}:${date}`;

// The routines (`o every day HH:MM`, SPEC §8.4) of live pages that have started by the day `date`, by time, as
// { id, time, title, checked }: `checked` when a live routine check exists for that day.
export function routinesOn(blocks, pages, checks, date, ref = new Date()) {
    const live = new Set(pages.filter(page => !page.deleted).map(page => page.id));
    const ticked = new Set(checks.filter(check => !check.deleted).map(check => check.id));
    return blocks
        .filter(block => !block.deleted && live.has(block.data.pageId))
        .flatMap(block => {
            const recurrence = parse(block.data.text).signifier === 'o' ? recurrenceOf(block, ref) : null;
            if (recurrence?.rule.unit !== 'day' || recurrence.anchor > date) return [];
            const { rest } = parse(block.data.text);
            const title = rest.slice(readRecurrence(rest).end).split('\n', 1)[0].trim();
            return [{ id: block.id, time: recurrence.time, title, checked: ticked.has(checkId(block.id, date)) }];
        })
        .sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : a.id < b.id ? -1 : 1));
}

// Today's Routines checklist: a tick writes a `routine-check` record for the day, which syncs; unticking tombstones it.
export function routinesPanel(date) {
    let checks = new Map();
    let clock;

    return {
        items: [],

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
            checks.set(id, record);
            item.checked = !item.checked;
            await putRecord(record);
        },
    };
}
