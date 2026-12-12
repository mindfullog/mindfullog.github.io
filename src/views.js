import { visibleOrder, buildTree, subtreeIn, effectiveParents } from './outline.js';
import { parse, linkedTitles } from './signifiers.js';
import { pageId, pageKind, normaliseTitle } from './records.js';
import { compare } from './hlc.js';
import { effectiveDate, recurrenceOf, pad, rangeOf, rangePhrase } from './dates.js';
import { occurrences, readRecurrence } from './recurrence.js';
import { journalHref, titleHref } from './route.js';

// Journal days come first, newest first; every other page follows by title.
function comparePages(a, b) {
    const aJournal = a.data.kind === 'journal';
    if (aJournal !== (b.data.kind === 'journal')) return aJournal ? -1 : 1;
    return aJournal ? compare(b.data.title, a.data.title) : compare(a.id, b.id);
}

// Blocks that link the page `targetId`, grouped by the page they are on, as { page, blocks, subtrees }. Journal days come
// first, newest first; blocks keep their outline order, and one inside another linking block is left to that block's subtree.
// The page's own blocks are not references to it. `subtrees` maps each linking block to { count, shown }: its live
// descendants, and the entries { block, depth, hasChildren } not hidden by `folds`, the folded blocks of foldState; a
// descendant is shown whether it links the page or not.
export function linkedReferences(blocks, pages, targetId, folds = {}) {
    const byPage = new Map();
    const onPage = new Map();
    for (const block of blocks) {
        if (block.deleted) continue;
        if (!onPage.has(block.data.pageId)) onPage.set(block.data.pageId, []);
        onPage.get(block.data.pageId).push(block);
        if (block.data.pageId === targetId) continue;
        if (!linkedTitles(block.data.text).some(title => pageId(title) === targetId)) continue;
        if (!byPage.has(block.data.pageId)) byPage.set(block.data.pageId, []);
        byPage.get(block.data.pageId).push(block);
    }
    return pages
        .filter(page => !page.deleted && byPage.has(page.id))
        .sort(comparePages)
        .map(page => {
            const own = byPage.get(page.id);
            const byId = new Map(own.map(block => [block.id, block]));
            const parentOf = effectiveParents(new Map(onPage.get(page.id).map(block => [block.id, block])));
            const inside = block => {
                for (let parent = parentOf.get(block.id); parent; parent = parentOf.get(parent)) {
                    if (byId.has(parent)) return true;
                }
                return false;
            };
            const tree = buildTree(onPage.get(page.id));
            const linking = visibleOrder(own).map(({ id }) => byId.get(id)).filter(block => !inside(block));
            return { page, blocks: linking, subtrees: new Map(linking.map(block => [block.id, referenceSubtree(tree, block.id, folds)])) };
        });
}

// The entries of `all`, as subtree gives them, not under a block that `folds` has folded, each with `hasChildren`. `cut` is
// the depth below which entries are hidden to start with: -1 hides everything.
function unfolded(all, folds, cut = null) {
    const shown = [];
    all.forEach((entry, i) => {
        if (cut !== null && entry.depth > cut) return;
        cut = folds[entry.block.id] ? entry.depth : null;
        shown.push({ ...entry, hasChildren: all[i + 1]?.depth > entry.depth });
    });
    return shown;
}

function referenceSubtree(tree, id, folds) {
    const all = subtreeIn(tree, id);
    return { count: all.length, shown: unfolded(all, folds, folds[id] ? -1 : null) };
}

// The blocks of other live pages whose effective date is exactly `title` (a day, a month for a month page, or a year for
// `future/YYYY`), as { block, page }.
// Untimed blocks come first, then by time; ties keep journal days newest first and outline order. The block `keep` stays listed
// while it is being edited, even when its text no longer has the date.
export function scheduledOn(blocks, pages, title, ref, keep = null) {
    const target = pageId(title);
    const wanted = pageKind(title) === 'future' ? normaliseTitle(title).slice('future/'.length) : title;
    const byPage = new Map();
    const times = new Map();
    for (const block of blocks) {
        if (block.deleted || block.data.pageId === target) continue;
        const found = effectiveDate(block, ref);
        if (block.id !== keep && found?.date !== wanted) continue;
        times.set(block.id, found?.time ?? '');
        if (!byPage.has(block.data.pageId)) byPage.set(block.data.pageId, []);
        byPage.get(block.data.pageId).push(block);
    }
    return pages
        .filter(page => !page.deleted && byPage.has(page.id))
        .sort(comparePages)
        .flatMap(page => {
            const own = byPage.get(page.id);
            const byId = new Map(own.map(block => [block.id, block]));
            return visibleOrder(own).map(({ id }) => ({ block: byId.get(id), page }));
        })
        .sort((a, b) => compare(times.get(a.block.id), times.get(b.block.id)));
}

// The names one level below the namespace `title` as { id, title }, by id: a page `reading/books/fiction` gives the child
// `reading/books` even when no page of that name exists. A live page of the name gives its own title.
export function namespaceChildren(pages, title) {
    const prefix = pageId(title) + '/';
    const depth = prefix.split('/').length - 1;
    const children = new Map();
    for (const page of pages) {
        if (page.deleted || !page.id.startsWith(prefix)) continue;
        const id = page.id.split('/').slice(0, depth + 1).join('/');
        const own = id === page.id;
        if (own || !children.has(id)) children.set(id, page.data.title.split('/').slice(0, depth + 1).join('/'));
    }
    return [...children].map(([id, name]) => ({ id, title: name })).sort((a, b) => compare(a.id, b.id));
}

// Every live task block (signifier `.`) on a live page, as { block, page }, ordered by page and then by outline order.
// The block `keep` stays listed while it is being edited, even when its text no longer makes it an open task.
export function openTasks(blocks, pages, keep = null) {
    const byPage = new Map();
    for (const block of blocks) {
        if (block.deleted) continue;
        if (!byPage.has(block.data.pageId)) byPage.set(block.data.pageId, []);
        byPage.get(block.data.pageId).push(block);
    }
    return pages
        .filter(page => !page.deleted)
        .sort(comparePages)
        .flatMap(page => {
            const own = byPage.get(page.id) ?? [];
            const byId = new Map(own.map(block => [block.id, block]));
            return visibleOrder(own)
                .map(({ id }) => byId.get(id))
                .filter(block => block.id === keep || parse(block.data.text).signifier === '.')
                .map(block => ({ block, page }));
        });
}

// The subtree of the block `id` in `tree`, the buildTree of its page, as { count, shown }: `count` is every live descendant and `shown`
// the ones not under a block that `folds` (as foldState gives it) has folded, as subtree gives them with `hasChildren`.
export function taskChildren(tree, id, folds) {
    const all = subtreeIn(tree, id);
    return { count: all.length, shown: unfolded(all, folds) };
}

// The first line of `rest` without its `every …` rule: what a recurring block is called.
const afterRule = rest => rest.slice(readRecurrence(rest)?.end ?? 0).split('\n', 1)[0].trim();

// Every live event block (signifier `o`) on a live page as a plain FullCalendar event. A recurring event, routines included,
// gives one event per occurrence between the days `from` and `to`, and a click opens the page it is written on. Any other
// event takes its own date; one with no date, or a time alone, is on the day of its journal page, and on any other page it
// has no day and is left out. A date of a month or a year is left out too: the calendar has no day to show it on. `href`
// is the page a click opens. Tasks, scheduled tasks and ideas show too, but only on a day of their own date, with
// `classNames` naming their kind (`cal-event`, `cal-task`, ...), which the calendar shows by colour and label; a migrated block is left out, as its copy is shown where it went.
const CALENDAR_KINDS = { o: 'event', '.': 'task', '<': 'scheduled', x: 'done', '~': 'cancelled', '!': 'idea' };

export function calendarEvents(blocks, pages, ref, { from, to } = {}) {
    const live = new Map(pages.filter(page => !page.deleted).map(page => [page.id, page]));
    const events = [];
    for (const block of blocks) {
        const page = live.get(block.data?.pageId);
        if (block.deleted || !page) continue;
        const { signifier, rest } = parse(block.data.text);
        const kind = CALENDAR_KINDS[signifier];
        if (!kind) continue;
        const found = effectiveDate(block, ref);
        if (kind !== 'event' && found?.precision !== 'day') continue;
        const recurrence = kind === 'event' ? recurrenceOf(block, ref) : null;
        const offset = block.data.text.length - rest.length;
        const body = found ? rest.slice(0, found.start - offset) + rest.slice(found.end - offset) : rest;
        const title = afterRule(body);
        if (recurrence) {
            if (!from || !to) continue;
            const { time } = recurrence;
            const href = titleHref(page.data.title);
            for (const day of occurrences(recurrence.rule, recurrence.anchor, from, to)) {
                events.push({ id: `${block.id}:${day}`, blockId: block.id, title, start: time ? `${day}T${time}` : day, allDay: !time, href, editable: false, classNames: ['cal-event'] });
            }
            continue;
        }
        if (found?.date && found.precision !== 'day') continue;
        const day = found?.date ?? (page.data.kind === 'journal' ? page.data.title : null);
        if (!day) continue;
        const time = found?.time ?? null;
        const event = { id: block.id, blockId: block.id, title, start: time ? `${day}T${time}` : day, allDay: !time, href: journalHref(day), classNames: [`cal-${kind}`] };
        const end = eventEnd(day, time, found);
        events.push(end ? { ...event, end } : event);
    }
    return events;
}

// Dates and times as UTC instants, so adding minutes does not meet a daylight saving change.
const instant = (day, time) => {
    const [year, month, date] = day.split('-').map(Number);
    const [hours, minutes] = (time ?? '00:00').split(':').map(Number);
    return Date.UTC(year, month - 1, date, hours, minutes);
};
const dayOf = at => new Date(at).toISOString().slice(0, 10);
const timeOf = at => new Date(at).toISOString().slice(11, 16);
const dayAfter = day => dayOf(instant(day) + 86400000);

// The FullCalendar end of an event on `day` at `time` with the range of `found`, or null. An all-day end is the day after
// the last one, as FullCalendar counts it.
function eventEnd(day, time, found) {
    if (found?.endDate) return time && found.endTime ? `${found.endDate}T${found.endTime}` : time ? `${dayAfter(found.endDate)}T00:00` : dayAfter(found.endDate);
    return found?.endTime && time ? `${day}T${found.endTime}` : null;
}

// The range of `found` moved to start on `day` at `time`, keeping its length, as { endDate, endTime }; empty when it had no
// range, or a time range is moved to a day with no time.
function movedRange(found, day, time) {
    if (!found?.endDate && !found?.endTime) return {};
    const base = found.date ?? day;
    // Without an end time the event runs to the end of its last day, so it keeps its number of days.
    if (!found.endTime) return rangeOf({ date: day, precision: 'day', time }, { endDate: dayOf(instant(day) + instant(found.endDate) - instant(base)) }) ?? {};
    const length = instant(found.endDate ?? base, found.endTime ?? found.time) - instant(base, found.time);
    const end = instant(day, time ?? found.time) + length;
    return rangeOf({ date: day, precision: 'day', time }, { endDate: dayOf(end), endTime: found.endTime ? timeOf(end) : null }) ?? {};
}

// The text of an event block created on the calendar for `day` (YYYY-MM-DD) at `time` (HH:MM, or null for all day).
export function eventText(title, day, time) {
    return `o ${day}${time ? ` ${time}` : ''} ${title.trim()}`;
}

// The text of an event moved on the calendar to `day` at `time`: its date phrase (and time) is replaced by the new ones, a
// range keeping the length it is shown with, or the new ones go after the signifier when it had none. The caller drops the override.
export function rescheduleText(text, createdAt, day, time, dateOverride) {
    const found = effectiveDate({ data: { text, createdAt, dateOverride } });
    const phrase = rangePhrase({ date: day, time, ...movedRange(found, day, time) });
    if (found) return text.slice(0, found.start) + phrase + text.slice(found.end);
    const at = text.length - parse(text).rest.length;
    return `${text.slice(0, at)}${phrase} ${text.slice(at)}`;
}

// `tasks` as openTasks gives them, grouped by their effective date against `today` as [{ name, tasks }], one per group in the
// order overdue, today, upcoming, undated. A month or year is overdue only once it has fully passed, and the current one is
// upcoming. Overdue and upcoming tasks are ordered by date; the others keep their order.
export function groupTasks(tasks, today) {
    const day = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    const groups = { overdue: [], today: [], upcoming: [], undated: [] };
    for (const task of tasks) {
        const found = effectiveDate(task.block, today);
        const now = found?.date && day.slice(0, found.date.length);
        const name = !found?.date ? 'undated' : found.date < now ? 'overdue' : found.date === now && found.precision === 'day' ? 'today' : 'upcoming';
        groups[name].push({ task, date: found?.date });
    }
    for (const name of ['overdue', 'upcoming']) groups[name].sort((a, b) => compare(a.date, b.date));
    return Object.entries(groups).map(([name, members]) => ({ name, tasks: members.map(({ task }) => task) }));
}

// The Future Log of `year` (SPEC §8.1) as { months: [{ month: 'YYYY-MM', items }] × 12, noMonth: items }, items being
// { block, page }. A block is listed when its effective date is in that year and it is a `<` block or dated after the month of
// `today`; a day or a month date goes in its month, a year date in noMonth. The page `future/YYYY` shows its own blocks as an
// outline, so only its dated ones are listed, in their month. Items are ordered by date, then as scheduledOn orders them.
export function futureLog(blocks, pages, year, today, keep = null) {
    const own = pageId(`future/${year}`);
    const now = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
    const byPage = new Map();
    const dates = new Map();
    for (const block of blocks) {
        if (block.deleted) continue;
        const found = effectiveDate(block, today);
        const date = found?.date ?? '';
        const later = found?.precision === 'year' ? date > now.slice(0, 4) : date.slice(0, 7) > now;
        const listed = date.slice(0, 4) === String(year) && (later || parse(block.data.text).signifier === '<');
        if (block.id !== keep && (!listed || (block.data.pageId === own && found.precision === 'year'))) continue;
        dates.set(block.id, date);
        if (!byPage.has(block.data.pageId)) byPage.set(block.data.pageId, []);
        byPage.get(block.data.pageId).push(block);
    }
    const items = pages
        .filter(page => !page.deleted && byPage.has(page.id))
        .sort(comparePages)
        .flatMap(page => {
            const mine = byPage.get(page.id);
            const byId = new Map(mine.map(block => [block.id, block]));
            return visibleOrder(mine).map(({ id }) => ({ block: byId.get(id), page }));
        })
        .sort((a, b) => compare(dates.get(a.block.id), dates.get(b.block.id)));
    const months = Array.from({ length: 12 }, (_, index) => ({ month: `${year}-${pad(index + 1)}`, items: [] }));
    const noMonth = [];
    for (const item of items) {
        const date = dates.get(item.block.id);
        if (date.length >= 7) months[Number(date.slice(5, 7)) - 1].items.push(item);
        else noMonth.push(item);
    }
    return { months, noMonth };
}

export const checkId = (blockId, date) => `routine-check:${blockId}:${date}`;

// The routines (`o every day HH:MM`, SPEC §8.4) of live pages that have started by the day `date`, by time, as
// { id, time, title, checked }: `checked` when a live routine check exists for that day.
export function routinesOn(blocks, pages, checks, date, ref = new Date()) {
    const live = new Set(pages.filter(page => !page.deleted).map(page => page.id));
    const ticked = new Set(checks.filter(check => !check.deleted).map(check => check.id));
    return blocks
        .filter(block => !block.deleted && live.has(block.data.pageId))
        .flatMap(block => {
            const { signifier, rest } = parse(block.data.text);
            const recurrence = signifier === 'o' ? recurrenceOf(block, ref) : null;
            if (recurrence?.rule.unit !== 'day' || recurrence.anchor > date) return [];
            return [{ id: block.id, time: recurrence.time, title: afterRule(rest), checked: ticked.has(checkId(block.id, date)) }];
        })
        .sort((a, b) => compare(a.time, b.time) || compare(a.id, b.id));
}
