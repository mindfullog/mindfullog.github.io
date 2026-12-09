// SPEC §8.2: `every` followed by `Nd`, `Nw`, `day HH:MM` (a routine), `month DD` or `year MM-DD`. Days are 'YYYY-MM-DD' strings.

const RULE = /^every[ \t]+(?:(\d+)([dw])|day[ \t]+(\d{1,2}):(\d{2})|month[ \t]+(\d{1,2})|year[ \t]+(\d{2})-(\d{2}))(?=\s|$)[ \t]*/i;

const pad = n => String(n).padStart(2, '0');
const toDate = day => new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
export const toDay = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const lastDay = (year, month) => new Date(year, month, 0).getDate();
// Day `date` of a month, or its last day when the month is shorter: `month 31` falls on 30 April and `year 02-29` on 28 February.
const clamped = (year, month, date) => toDay(new Date(year, month - 1, Math.min(date, lastDay(year, month))));

// The rule at the start of `rest` (the text after a block's signifier) as { rule, end }, `end` taking in the spaces after it,
// or null. A rule is { unit: 'd' | 'w', n } | { unit: 'day', time: 'HH:MM' } | { unit: 'month', day } | { unit: 'year', month, day }.
export function readRecurrence(rest) {
    const m = RULE.exec(rest);
    if (!m) return null;
    const [, n, unit, hours, minutes, monthDay, month, day] = m;
    let rule = null;
    if (n !== undefined && Number(n) >= 1) rule = { unit: unit.toLowerCase(), n: Number(n) };
    else if (hours !== undefined && Number(hours) <= 23 && Number(minutes) <= 59) rule = { unit: 'day', time: `${pad(Number(hours))}:${minutes}` };
    else if (monthDay !== undefined && Number(monthDay) >= 1 && Number(monthDay) <= 31) rule = { unit: 'month', day: Number(monthDay) };
    else if (month !== undefined && Number(month) >= 1 && Number(month) <= 12 && Number(day) >= 1 && Number(day) <= lastDay(2000, Number(month))) rule = { unit: 'year', month: Number(month), day: Number(day) };
    return rule && { rule, end: m[0].length };
}

// The first occurrence of `rule` strictly after the day `after`. An `Nd` or `Nw` rule counts from `after` itself.
export function nextOccurrence(rule, after) {
    const date = toDate(after);
    const [year, month] = [date.getFullYear(), date.getMonth() + 1];
    if (rule.unit === 'd' || rule.unit === 'w') return toDay(new Date(year, month - 1, date.getDate() + rule.n * (rule.unit === 'w' ? 7 : 1)));
    if (rule.unit === 'day') return toDay(new Date(year, month - 1, date.getDate() + 1));
    if (rule.unit === 'month') {
        const here = clamped(year, month, rule.day);
        return here > after ? here : clamped(month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1, rule.day);
    }
    const here = clamped(year, rule.month, rule.day);
    return here > after ? here : clamped(year + 1, rule.month, rule.day);
}

// The occurrences of `rule` from `anchor` on that fall in [from, to], in order. An `Nd` or `Nw` rule steps from `anchor`;
// the other rules start at their first day on or after it.
export function occurrences(rule, anchor, from, to) {
    const out = [];
    const start = toDate(anchor);
    const before = toDay(new Date(start.getFullYear(), start.getMonth(), start.getDate() - 1));
    let day = nextOccurrence(rule, before);
    if (rule.unit === 'd' || rule.unit === 'w') {
        const step = rule.n * (rule.unit === 'w' ? 7 : 1);
        const skipped = Math.max(0, Math.floor((toDate(from) - start) / 864e5 / step));
        day = toDay(new Date(start.getFullYear(), start.getMonth(), start.getDate() + skipped * step));
    }
    while (day <= to) {
        if (day >= from) out.push(day);
        day = nextOccurrence(rule, day);
    }
    return out;
}
