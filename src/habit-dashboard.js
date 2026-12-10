import { habitDefinitions } from './habits.js';
import { entriesFor, series, streaks } from './habit-stats.js';
import { pageHref } from './route.js';
import { pad } from './dates.js';

const SPAN = { day: 14, week: 12, month: 12 };

// The range a scale charts, ending on `today`: the last 14 days, the last 12 weeks (from a Monday), the last 12 months (from the 1st).
function rangeOf(scale, today) {
    const [year, month, day] = today.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (scale === 'month') date.setUTCMonth(date.getUTCMonth() - (SPAN.month - 1), 1);
    else date.setUTCDate(date.getUTCDate() - (scale === 'week' ? ((date.getUTCDay() + 6) % 7) + 7 * (SPAN.week - 1) : SPAN.day - 1));
    return { from: `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`, to: today };
}

// One card for each habit page, by name: { name, href, goal, streaks, labels, values }, the chart series at `scale`.
export function habitDashboard(blocks, pages, today, scale) {
    const range = rangeOf(scale, today);
    return [...habitDefinitions(blocks, pages).values()]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(habit => {
            const entries = entriesFor(habit.name, blocks, pages);
            const points = series(entries, scale, range);
            return {
                name: habit.name,
                href: pageHref(`habits/${habit.name}`),
                goal: habit.goal,
                streaks: streaks(entries, today),
                labels: points.map(point => point.label),
                values: points.map(point => point.value),
            };
        });
}
