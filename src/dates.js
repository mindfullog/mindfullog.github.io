import { parse as chrono } from '../vendor/chrono.esm.js';
import { parse } from './signifiers.js';
import { readRecurrence, toDay } from './recurrence.js';

export const pad = n => String(n).padStart(2, '0');
const MONTH = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const monthNumber = name => ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(name.slice(0, 3).toLowerCase()) + 1;
const END = String.raw`(?=\s|$)`;
const TIME = String.raw`(\d{1,2}):(\d{2})${END}`;
// A time straight before a range dash, as in 14:30-15:30; it counts only when the range is read.
const TIME_DASH = String.raw`(\d{1,2}):(\d{2})(?=[-–—])`;
const RANGE = /^[ \t]*(?:-|–|—|~|(?:to|through|until|till)(?=[ \t]))[ \t]*/i;
const RANGE_IN = /[ \t]*(?:-|–|—|~|\b(?:to|through|until|till)\b)[ \t]*/gi;
const CLOCK = /^(\d{1,2})(?::(\d{2}))?[ \t]*([ap]m)?(?=\s|$)/i;
const AFTER_DATE = new RegExp(String.raw`^[ \t]+${TIME}`);
const TIME_ALONE = new RegExp(`^${TIME}`);
const AFTER_DATE_DASH = new RegExp(String.raw`^[ \t]+${TIME_DASH}`);
const TIME_ALONE_DASH = new RegExp(`^${TIME_DASH}`);

const day = (year, month, date) => {
    const real = new Date(year, month - 1, date);
    return real.getMonth() === month - 1 && real.getDate() === Number(date) ? { date: `${year}-${pad(month)}-${pad(date)}`, precision: 'day' } : null;
};
const month = (year, number) => (number >= 1 && number <= 12 ? { date: `${year}-${pad(number)}`, precision: 'month' } : null);

// The formats chrono does not read; each gives { date, precision } or null when the numbers are not a date.
const CUSTOM = [
    [new RegExp(String.raw`^(\d{4})[ \t]+(${MONTH})[ \t]+(\d{1,2})${END}`, 'i'), (_, y, m, d) => day(y, monthNumber(m), d)],
    [new RegExp(String.raw`^(\d{4})[ \t]+(${MONTH})${END}`, 'i'), (_, y, m) => month(y, monthNumber(m))],
    [new RegExp(String.raw`^(\d{4})-(\d{2})${END}`), (_, y, m) => month(y, Number(m))],
    [new RegExp(String.raw`^(\d{4})${END}`), (_, y) => ({ date: y, precision: 'year' })],
    [new RegExp(String.raw`^\+(\d+)([dw])${END}`), (_, n, unit, ref) => {
        const later = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + Number(n) * (unit === 'w' ? 7 : 1));
        return day(later.getFullYear(), later.getMonth() + 1, later.getDate());
    }],
];

const clock = (hours, minutes) => (hours <= 23 && minutes <= 59 ? `${pad(hours)}:${pad(minutes)}` : null);

// A time such as 15:30, 3pm or 3:30pm at the start of `text`, as { time, end }, or null.
function readClock(text) {
    const match = CLOCK.exec(text);
    if (!match || (match[2] === undefined && !match[3])) return null;
    let hours = Number(match[1]);
    if (match[3]) {
        if (hours < 1 || hours > 12) return null;
        hours = (hours % 12) + (match[3].toLowerCase() === 'pm' ? 12 : 0);
    }
    const time = clock(hours, Number(match[2] ?? 0));
    return time && { time, end: match[0].length };
}

// chrono's reading of the start of `line`. A range it reads is cut back to its start: the range is read by readEnd, the
// same way for every format.
function chronoStart(line, ref) {
    const at = text => chrono(text, ref, { forwardDate: true }).find(result => result.index === 0);
    const found = at(line);
    if (!found?.end) return found;
    for (const { index } of [...found.text.matchAll(RANGE_IN)].reverse()) {
        const start = at(line.slice(0, index));
        if (start && !start.end && start.text.length === index) return start;
    }
    return found;
}

function readDate(line, ref) {
    for (const [pattern, build] of CUSTOM) {
        const match = pattern.exec(line);
        const found = match && build(...match, ref);
        if (found) return { ...found, end: match[0].length, time: null };
    }
    const found = chronoStart(line, ref);
    if (!found) return null;
    const { start } = found;
    const precision = start.isCertain('day') || start.isCertain('weekday') ? 'day' : start.isCertain('month') ? 'month' : start.isCertain('year') ? 'year' : null;
    if (!precision) return null;
    const date = { day: `${start.get('year')}-${pad(start.get('month'))}-${pad(start.get('day'))}`, month: `${start.get('year')}-${pad(start.get('month'))}`, year: `${start.get('year')}` }[precision];
    const time = start.isCertain('hour') ? clock(start.get('hour'), start.get('minute')) : null;
    return { date, precision, end: found.text.length, time };
}

// The end of a range that starts with `start`, as { endDate, endTime }, or null when it does not end after it starts. An end
// on the start's day is a time on that day.
export function rangeOf({ date, precision, time }, { endDate, endTime }) {
    const last = endDate === date ? null : endDate;
    if (last) return date && precision === 'day' && last > date ? { endDate: last, endTime: time ? endTime ?? null : null } : null;
    return endTime && time && endTime > time ? { endDate: null, endTime } : null;
}

// The range after the start phrase, from the start of `tail`: `-`, `–` or `to`, then a time or a day with an optional time.
function readEnd(tail, start, ref) {
    const dash = RANGE.exec(tail);
    if (!dash) return null;
    const rest = tail.slice(dash[0].length);
    const time = readClock(rest);
    const day = !time && start.precision === 'day' ? readStart(rest, ref, false, false) : null;
    const until = time ? { endTime: time.time, length: time.end } : day?.precision === 'day' ? { endDate: day.date, endTime: day.time, length: day.end } : null;
    const range = until && rangeOf(start, until);
    return range && { ...range, length: dash[0].length + until.length };
}

// The phrase of a date with its range, as it is written in a block's text, or with `dash` as it is shown on a chip.
export function rangePhrase({ date, time, endDate, endTime }, dash = '-') {
    const start = [date, time].filter(Boolean).join(' ');
    if (endDate) return `${start} ${dash} ${[endDate, endTime].filter(Boolean).join(' ')}`;
    return endTime ? `${start}${dash}${endTime}` : start;
}

// Reads the date at the start of the first line of `text`, which is the text after a block's signifier. Gives
// { date: 'YYYY-MM-DD' | 'YYYY-MM' | 'YYYY', precision: 'day' | 'month' | 'year', time: 'HH:MM' | null, endDate, endTime, start, end }
// with the span of the phrase, or null. A time counts after the date, or on its own when `event` is set; its date is then null.
// A range (`fri 14:30-15:30`, `2027 Mar 14 - 2027 Mar 16`) gives `endDate` (null on the same day) and `endTime`; they are null without one.
export function parseDate(text, ref, { event = false } = {}) {
    const line = text.split('\n', 1)[0];
    const dashed = readStart(line, ref, event, true);
    const range = dashed && readEnd(line.slice(dashed.end), dashed, ref);
    const found = range ? dashed : readStart(line, ref, event, false);
    if (!found) return null;
    return { ...found, endDate: range?.endDate ?? null, endTime: range?.endTime ?? null, end: found.end + (range?.length ?? 0) };
}

// The start of a date phrase; `dashed` also takes a time that runs straight into a range dash.
function readStart(line, ref, event, dashed = false) {
    const alone = event && (TIME_ALONE.exec(line) ?? (dashed && TIME_ALONE_DASH.exec(line)));
    const only = alone && clock(Number(alone[1]), Number(alone[2]));
    if (only) return { date: null, precision: null, time: only, start: 0, end: alone[0].length };
    const found = readDate(line, ref);
    if (!found) return null;
    if (found.time === null) {
        const tail = line.slice(found.end);
        const after = AFTER_DATE.exec(tail) ?? (dashed && AFTER_DATE_DASH.exec(tail));
        const time = after && clock(Number(after[1]), Number(after[2]));
        if (time) return { ...found, time, start: 0, end: found.end + after[0].length };
    }
    return { ...found, start: 0 };
}

const OVERRIDE = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;

// A `dateOverride` comes from a peer, so only a real YYYY, YYYY-MM or YYYY-MM-DD is taken; anything else is no override.
function overrideDate(value) {
    const match = typeof value === 'string' && OVERRIDE.exec(value);
    if (!match) return null;
    const [, year, monthPart, dayPart] = match;
    if (dayPart) return day(year, Number(monthPart), Number(dayPart));
    return monthPart ? month(year, Number(monthPart)) : { date: year, precision: 'year' };
}

export const isDateValue = value => overrideDate(value) !== null;

// Relative phrases ("fri", "march") are read against the day the block was written, so its date does not move with the
// clock; `fallback` stands in for a block without a usable `createdAt`.
function writtenAt(block, fallback) {
    const created = new Date(block.data.createdAt);
    return Number.isNaN(created.getTime()) ? fallback : created;
}

// The date of a block record, or null: the text's, unless `data.dateOverride` replaces it (a valid ISO value) or removes it
// (`false`). Only a block with a signifier other than the note's has one. `start` and `end` are offsets into the whole text.
export function effectiveDate(block, fallback = new Date()) {
    const { text, dateOverride } = block.data;
    const { signifier, rest } = parse(text);
    if (signifier === '-' || dateOverride === false) return null;
    const recurrence = readRecurrence(rest);
    // Extra spaces after the signifier, as in `.  tomorrow 2pm`, do not hide the date.
    const body = (recurrence ? rest.slice(recurrence.end) : rest).replace(/^[ \t]+/, '');
    const found = parseDate(body, writtenAt(block, fallback), { event: signifier === 'o' });
    if (!found) return null;
    const offset = text.length - body.length;
    const date = { ...found, ...overrideDate(dateOverride), start: found.start + offset, end: found.end + offset };
    return date.endDate && !rangeOf(date, date) ? { ...date, endDate: null, endTime: null } : date;
}

// A recurring block (SPEC §8.4) as { rule, anchor, time }: the rule, the day its occurrences start from (its own date, or the
// day it was written) and the time of each occurrence, if it has one. Null when the block does not recur or is a note.
export function recurrenceOf(block, fallback = new Date()) {
    const { signifier, rest } = parse(block.data.text);
    const recurrence = signifier === '-' ? null : readRecurrence(rest);
    if (!recurrence) return null;
    const found = effectiveDate(block, fallback);
    const written = writtenAt(block, fallback);
    const anchor = found?.precision === 'day' ? found.date : toDay(written);
    return { rule: recurrence.rule, anchor, time: recurrence.rule.time ?? found?.time ?? null };
}

// `text` with the range of its date phrase changed by `patch` ({ time, endDate, endTime }, where '' clears one), or null when
// it has no date phrase or the range would not end after it starts. The effective date is written, so an override moves into the text.
export function rangeText(text, createdAt, dateOverride, patch) {
    const found = effectiveDate({ data: { text, createdAt, dateOverride } });
    if (!found) return null;
    const value = { ...found, ...Object.fromEntries(Object.entries(patch).map(([key, part]) => [key, part || null])) };
    const ranged = value.endDate || value.endTime;
    const range = ranged ? rangeOf(value, value) : { endDate: null, endTime: null };
    return range && text.slice(0, found.start) + rangePhrase({ ...value, ...range }) + text.slice(found.end);
}

const CLOCK_TIME = /(?:\bat\s+)?(?:\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b|\b\d{1,2}:\d{2}\b)/gi;

// The date phrase of a block's text as written, without its time, or null. An override belongs to this phrase.
export function datePhrase(text, createdAt) {
    const found = effectiveDate({ data: { text, createdAt } });
    return found && text.slice(found.start, found.end).replace(CLOCK_TIME, '').replace(/\s+/g, ' ').trim();
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// An ISO day or month as it is shown inside blocks and links: `25 Dec` in the current year, `25 Dec 2027` in another year
// (and `Dec` / `Mar 2027` for months). Anything else, such as a page title, is shown as it is.
export function displayDate(value, now = new Date()) {
    const match = typeof value === 'string' && /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value);
    if (!match) return value;
    const [, year, monthPart, dayPart] = match;
    const monthName = SHORT_MONTHS[Number(monthPart) - 1];
    const currentYear = (now instanceof Date ? now : new Date()).getFullYear();
    const sameYear = Number(year) === currentYear;
    if (dayPart) return sameYear ? `${Number(dayPart)} ${monthName}` : `${Number(dayPart)} ${monthName} ${year}`;
    return sameYear ? monthName : `${monthName} ${year}`;
}

// A journal day heading in the feed: `17 Dec · Thu`. Anything else is returned as-is.
export function journalDate(value) {
    const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return value;
    const [, year, monthPart, dayPart] = match;
    const date = new Date(Number(year), Number(monthPart) - 1, Number(dayPart));
    return `${Number(dayPart)} ${SHORT_MONTHS[Number(monthPart) - 1]} · ${SHORT_DAYS[date.getDay()]}`;
}

// A journal day heading when selected from the calendar/date-picker: `17 Dec '26 Thu`.
// Anything else falls back to `displayDate`.
export function selectedJournalDate(value, now = new Date()) {
    const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return displayDate(value, now);
    const [, year, monthPart, dayPart] = match;
    const date = new Date(Number(year), Number(monthPart) - 1, Number(dayPart));
    return `${Number(dayPart)} ${SHORT_MONTHS[Number(monthPart) - 1]} '${year.slice(-2)} ${SHORT_DAYS[date.getDay()]}`;
}

// Full human-readable date for hover tooltips, e.g. `Thursday, 17 December 2026`.
export function fullDateTooltip(value) {
    const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return '';
    const [, year, monthPart, dayPart] = match;
    const date = new Date(Number(year), Number(monthPart) - 1, Number(dayPart));
    return date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

// The `count` months after the month of `today`, as { value: 'YYYY-MM', label: 'January 2027' }.
export function futureMonths(today, count = 24) {
    return Array.from({ length: count }, (_, index) => {
        const first = new Date(today.getFullYear(), today.getMonth() + index + 1, 1);
        return { value: `${first.getFullYear()}-${pad(first.getMonth() + 1)}`, label: first.toLocaleString('en-IN', { month: 'long', year: 'numeric' }) };
    });
}
