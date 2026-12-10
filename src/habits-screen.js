import { allRecords } from './store.js';
import { habitDashboard } from './habit-dashboard.js';
import { displayDate } from './dates.js';
import { parseRoute } from './route.js';
import { toDay } from './recurrence.js';
import { onRoute } from './shell.js';

const color = name => `rgb(${getComputedStyle(document.documentElement).getPropertyValue(`--c-${name}`).trim().replace(/ /g, ',')})`;

// The Habits screen: one card for each habit page with its streaks and a Chart.js chart (loaded by a script tag in
// index.html) at a day, week or month scale. The chart is drawn from the cards; each card also carries its series in data attributes for the e2e tests.
export function habitsScreen() {
    const charts = new Map();

    return {
        cards: [],
        scale: 'day',
        loaded: false,

        init() {
            const open = ({ screen }) => {
                if (screen === 'habits') this.load();
            };
            onRoute(open);
            open(parseRoute(location.hash));
        },

        setScale(scale) {
            this.scale = scale;
            return this.load();
        },

        async load() {
            const [blocks, pages] = await Promise.all([allRecords('block'), allRecords('page')]);
            this.cards = habitDashboard(blocks, pages, toDay(new Date()), this.scale);
            this.loaded = true;
            // The canvases exist only after Alpine has rendered the cards, and a hidden screen has no size to draw at.
            await this.$nextTick();
            this.draw();
        },

        draw() {
            const live = new Set();
            for (const canvas of this.$root.querySelectorAll('canvas[data-habit]')) {
                const card = this.cards.find(card => card.name === canvas.dataset.habit);
                if (!card) continue;
                live.add(canvas.dataset.habit);
                const datasets = [{ type: 'bar', label: card.name, data: card.values, backgroundColor: color('accent'), order: 2 }];
                if (card.goal !== null) {
                    datasets.push({ type: 'line', label: 'Goal', data: card.values.map(() => card.goal), borderColor: color('danger'), borderDash: [6, 4], borderWidth: 2, pointRadius: 0, fill: false, order: 1 });
                }
                const data = { labels: card.labels.map(displayDate), datasets };
                const chart = charts.get(card.name);
                if (chart?.canvas === canvas) {
                    chart.data = data;
                    chart.update();
                    continue;
                }
                chart?.destroy();
                charts.set(card.name, new window.Chart(canvas, {
                    data,
                    options: {
                        animation: false,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                        scales: {
                            x: { ticks: { color: color('muted'), maxRotation: 0, autoSkip: true }, grid: { display: false } },
                            y: { beginAtZero: true, ticks: { color: color('muted') }, grid: { color: color('line') } },
                        },
                    },
                }));
            }
            for (const [name, chart] of charts) {
                if (live.has(name)) continue;
                chart.destroy();
                charts.delete(name);
            }
        },
    };
}
