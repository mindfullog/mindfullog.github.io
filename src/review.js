import { parse, findLinks } from './signifiers.js';
import { markersOf } from './markers.js';
import { habitDefinitions } from './habits.js';
import { entriesFor, streaks } from './habit-stats.js';
import { parse as parseHlc } from './hlc.js';
import { toDay } from './recurrence.js';
import { pad } from './dates.js';

const TOP = 10;
const DAY = 86400000;
const toMs = day => Date.UTC(...day.split('-').map((part, index) => (index === 1 ? part - 1 : +part)));
const fromMs = ms => {
    const date = new Date(ms);
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};

// The days { from, to } (inclusive) of the ISO week (Monday to Sunday) or the calendar month that holds `day`.
export function reviewRange(kind, day) {
    if (kind === 'month') {
        const [year, month] = day.split('-').map(Number);
        return { from: `${day.slice(0, 7)}-01`, to: fromMs(Date.UTC(year, month, 0)) };
    }
    const monday = toMs(day) - ((new Date(toMs(day)).getUTCDay() + 6) % 7) * DAY;
    return { from: fromMs(monday), to: fromMs(monday + 6 * DAY) };
}

const top = counts => [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, TOP);

function tally(blocks, namesOf) {
    const counts = new Map();
    for (const block of blocks) for (const name of namesOf(block.data.text)) counts.set(name, (counts.get(name) ?? 0) + 1);
    return top(counts);
}

const tagsOf = text => {
    const found = findLinks(text).filter(({ start }) => text[start] === '#').map(({ title }) => `#${title}`);
    return [...new Set(found)];
};

// Counts for the days { from, to } of a review, as of `today`, over every record (SPEC §8.13). A task is completed, or a block
// migrated, in the period by the day of its `stateAt`, else of its last edit. Tags, contexts and projects count the blocks
// created in the period.
export function reviewStats(records, { from, to, today }) {
    const pages = records.filter(record => record.type === 'page');
    const blocks = records.filter(record => record.type === 'block' && !record.deleted);
    const inRange = day => day >= from && day <= to;
    const stateDay = block => toDay(new Date(block.data.stateAt ?? parseHlc(block.hlc).wallMs));
    const createdIn = blocks.filter(block => inRange(toDay(new Date(block.data.createdAt))));
    const withSignifier = signifier => blocks.filter(block => parse(block.data.text).signifier === signifier && inRange(stateDay(block))).length;
    const live = pages.filter(page => !page.deleted);
    const withBlocks = new Set(blocks.map(block => block.data.pageId));
    const elapsed = Math.max(0, (toMs(to < today ? to : today) - toMs(from)) / DAY + 1);
    const habits = [...habitDefinitions(blocks, pages).values()].map(habit => {
        const entries = entriesFor(habit, blocks, pages);
        const days = new Set(entries.map(entry => entry.date).filter(inRange)).size;
        return { name: habit.name, days, of: elapsed, ...streaks(entries, today) };
    }).sort((a, b) => a.name.localeCompare(b.name));
    return {
        tasksDone: withSignifier('x'),
        migrated: withSignifier('>'),
        journalDays: live.filter(page => page.data.kind === 'journal' && inRange(page.data.title) && withBlocks.has(page.id)).length,
        pagesCreated: live.filter(page => page.data.kind === 'named' && inRange(toDay(new Date(page.data.createdAt)))).length,
        habits,
        tags: tally(createdIn, tagsOf),
        contexts: tally(createdIn, text => [...new Set(markersOf(text).filter(marker => marker[0] === '@'))]),
        projects: tally(createdIn, text => [...new Set(markersOf(text).filter(marker => marker[0] === '+'))]),
    };
}
