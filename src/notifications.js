import { parse } from './signifiers.js';
import { effectiveDate } from './dates.js';
import { toDay } from './recurrence.js';
import { openTasks, groupTasks, calendarEvents } from './views.js';

// Local notifications (SPEC §8.12). Pure rules live here; src/notify.js touches the Notification API.

export const NOTIFY_DEFAULTS = { enabled: false, lead: 10 };
const MAX_LEAD = 1440;

// Node setting, kept in `meta`. A lead that is not a number of minutes from 0 to a day keeps the default: alerts look a day ahead.
export function notifySettings(stored) {
    const lead = typeof stored?.lead === 'number' ? stored.lead : NaN;
    return {
        enabled: stored?.enabled === true,
        lead: Number.isFinite(lead) && lead >= 0 && lead <= MAX_LEAD ? lead : NOTIFY_DEFAULTS.lead,
    };
}

export const canNotify = (settings, permission) => settings?.enabled === true && permission === 'granted';

const PHASE_TITLES = { focus: 'Focus finished', break: 'Break over', long: 'Long break over', meditation: 'Meditation complete' };
const PHASE_BODIES = { focus: 'Time to confirm your intention.', break: 'Back to focus.', long: 'Back to focus.', meditation: 'Well done.' };

// The notification for the end of a timer phase. The tag is the same for the same phase of the same block.
export function phaseEndNotice(timer, blockKey = '') {
    return { title: PHASE_TITLES[timer.phase], body: PHASE_BODIES[timer.phase], tag: `timer:${blockKey}:${timer.startedAt}:${timer.phase}` };
}

const MINUTE = 60_000;
const DAY = 86_400_000;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const startOf = start => {
    const [day, time] = start.split('T');
    const [year, month, date] = day.split('-').map(Number);
    const [hours, minutes] = time.split(':').map(Number);
    return new Date(year, month - 1, date, hours, minutes).getTime();
};

// The timed events (recurring ones as one per occurrence) of the days around `now`, as { key, title, start (ms), at 'HH:MM' }.
// The key names the occurrence, and changes if the event is moved.
function timedEvents(records, now) {
    const blocks = records.filter(record => record.type === 'block');
    const pages = records.filter(record => record.type === 'page');
    const range = { from: toDay(new Date(now.getTime() - DAY)), to: toDay(new Date(now.getTime() + DAY)) };
    return calendarEvents(blocks, pages, now, range)
        .filter(event => !event.allDay && event.classNames.includes('cal-event'))
        .map(event => ({ key: `event:${event.id}@${event.start}`, title: event.title, start: startOf(event.start), at: event.start.slice(11, 16) }));
}

// What a task block is called: its first line without the signifier and its date phrase.
function taskTitle(block, ref) {
    const { rest } = parse(block.data.text);
    const found = effectiveDate(block, ref);
    const offset = block.data.text.length - rest.length;
    const body = found ? rest.slice(0, found.start - offset) + rest.slice(found.end - offset) : rest;
    return body.split('\n', 1)[0].replace(/\s+/g, ' ').trim();
}

// The summary shown when the app opens, as { title, body }, or null when there is nothing to say: open tasks dated today and
// timed events starting within the next hour.
export function dueSummary(records, now) {
    const blocks = records.filter(record => record.type === 'block');
    const pages = records.filter(record => record.type === 'page');
    const today = groupTasks(openTasks(blocks, pages), now).find(group => group.name === 'today').tasks;
    const events = timedEvents(records, now)
        .filter(event => event.start >= now.getTime() && event.start <= now.getTime() + 60 * MINUTE)
        .sort((a, b) => a.start - b.start);
    if (today.length === 0 && events.length === 0) return null;
    const titles = today.map(({ block }) => taskTitle(block, now)).filter(Boolean);
    const lines = [];
    if (titles.length) lines.push(titles.length > 3 ? `${titles.slice(0, 3).join(', ')} and ${titles.length - 3} more` : titles.join(', '));
    lines.push(...events.map(event => `${event.at} ${event.title}`));
    const parts = [];
    if (today.length) parts.push(`${plural(today.length, 'task')} due today`);
    if (events.length) parts.push(`${plural(events.length, 'event')} in the next hour`);
    return { title: parts.join(', '), body: lines.join('\n') };
}

// The timed event occurrences whose alert (`lead` minutes before the start) has come, as { key, title, start (ms), at }, until
// `grace` ms after the start. Each occurrence has its own key, for the caller to notify once.
export function upcomingAlerts(records, { now, lead, grace }) {
    const time = now.getTime();
    return timedEvents(records, now)
        .filter(event => event.start - lead * MINUTE <= time && time < event.start + grace)
        .sort((a, b) => a.start - b.start);
}
