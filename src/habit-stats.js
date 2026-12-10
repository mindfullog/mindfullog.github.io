import { parseEntry } from './habits.js';
import { normaliseTitle } from './records.js';
import { pad } from './dates.js';
import { toDay as localDay } from './recurrence.js';

const DAY = 86400000;
const toMs = day => Date.UTC(...day.split('-').map((part, index) => (index === 1 ? part - 1 : +part)));
const toDay = ms => {
    const date = new Date(ms);
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};
const bucketOf = {
    day: day => day,
    week: day => toDay(toMs(day) - ((new Date(toMs(day)).getUTCDay() + 6) % 7) * DAY),
    month: day => day.slice(0, 7),
};

// Every live entry `= <habit> [value]` of habit { name, type, params, chart } (a definition of `habitDefinitions`), as { date, amount }.
// A journal page's entry is dated by the page, an entry on any other page by the local day its block was created. A boolean habit
// counts 1 a day. Otherwise the amount is the first value, or the product of the values when the habit has several params or
// `chart:: volume` (so 60x10 is 600), and 1 for an entry without values. An entry whose value is not numbers is left out.
export function entriesFor(habit, blocks, pages) {
    const days = new Map(pages.filter(page => !page.deleted).map(page => [page.id, page.data.kind === 'journal' ? page.data.title : null]));
    const name = normaliseTitle(habit.name);
    const volume = habit.params.length > 1 || habit.chart === 'volume';
    const entries = [];
    for (const block of blocks) {
        if (block.deleted || !days.has(block.data.pageId)) continue;
        const entry = parseEntry(block.data.text);
        if (!entry?.values || normaliseTitle(entry.habit) !== name) continue;
        const date = days.get(block.data.pageId) ?? localDay(new Date(block.data.createdAt));
        if (habit.type === 'boolean') {
            if (!entries.some(seen => seen.date === date)) entries.push({ date, amount: 1 });
        } else {
            const [first = 1] = entry.values;
            entries.push({ date, amount: volume ? entry.values.reduce((product, value) => product * value, 1) : first });
        }
    }
    return entries;
}

// One point per day, week (starting Monday, labelled by its Monday) or month (labelled YYYY-MM) of range { from, to } (days,
// inclusive), as { label, value }. A day's value is its sum; a week's or month's is the average per day, counting the days
// without entries as 0 and only the days inside the range.
export function series(entries, scale, { from, to }) {
    const bucket = bucketOf[scale];
    const sums = new Map();
    for (let ms = toMs(from); ms <= toMs(to); ms += DAY) {
        const label = bucket(toDay(ms));
        const point = sums.get(label) ?? { total: 0, days: 0 };
        point.days++;
        sums.set(label, point);
    }
    for (const { date, amount } of entries) {
        const point = sums.get(bucket(date));
        if (point && date >= from && date <= to) point.total += amount;
    }
    return [...sums].map(([label, { total, days }]) => ({ label, value: scale === 'day' ? total : total / days }));
}

// The run of consecutive days with an entry that ends today, or yesterday while today has none, and the longest run ever.
export function streaks(entries, today) {
    const days = new Set(entries.map(entry => entry.date));
    let best = 0;
    for (const day of days) {
        if (days.has(toDay(toMs(day) - DAY))) continue;
        let length = 0;
        while (days.has(toDay(toMs(day) + length * DAY))) length++;
        best = Math.max(best, length);
    }
    let current = 0;
    for (let ms = toMs(days.has(today) ? today : toDay(toMs(today) - DAY)); days.has(toDay(ms)); ms -= DAY) current++;
    return { current, best };
}
