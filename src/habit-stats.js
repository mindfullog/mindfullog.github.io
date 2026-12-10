import { parseEntry } from './habits.js';
import { normaliseTitle } from './records.js';
import { pad } from './dates.js';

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

// Every live entry `= <habit> [value]` on a journal page, as { date, amount }: the product of its values (so 60x10 is 600),
// 1 for a boolean entry. An entry whose value is not numbers is left out.
export function entriesFor(habit, blocks, pages) {
    const days = new Map(pages.filter(page => !page.deleted && page.data.kind === 'journal').map(page => [page.id, page.data.title]));
    const name = normaliseTitle(habit);
    const entries = [];
    for (const block of blocks) {
        const date = !block.deleted && days.get(block.data.pageId);
        const entry = date && parseEntry(block.data.text);
        if (!entry?.values || normaliseTitle(entry.habit) !== name) continue;
        entries.push({ date, amount: entry.values.reduce((product, value) => product * value, 1) });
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
