import { journalTitle } from './records.js';
import { pageHeading } from './editor.js';

const toDate = title => {
    const [year, month, day] = title.split('-').map(Number);
    return new Date(year, month - 1, day);
};

const isDay = title => /^\d{4}-\d{2}-\d{2}$/.test(title) && journalTitle(toDate(title)) === title;

// The next batch of days to show below the ones already loaded: strictly older than `last`, newest first.
export function nextDays(titles, last, count) {
    return [...new Set(titles)].filter(title => isDay(title) && title < last).sort().reverse().slice(0, count);
}

export function dayHeading(title) {
    return pageHeading(toDate(title));
}
