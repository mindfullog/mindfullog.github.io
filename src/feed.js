import { journalTitlesBefore } from './store.js';
import { pageHeading } from './editor.js';
import { nextDays, dayHeading } from './days.js';
import { parseRoute } from './route.js';
import { onRoute } from './shell.js';

const BATCH = 7;

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

// Waits until `ready()` holds or `ms` pass, and says whether the person scrolled meanwhile.
async function scrolledWhileWaiting(ready, ms) {
    let scrolled = false;
    const stop = () => { scrolled = true; };
    const events = ['wheel', 'touchstart', 'mousedown', 'keydown'];
    events.forEach(name => window.addEventListener(name, stop, { passive: true }));
    try {
        for (let waited = 0; !scrolled && !ready() && waited < ms; waited += 50) await pause(50);
        return scrolled;
    } finally {
        events.forEach(name => window.removeEventListener(name, stop));
    }
}

const settled = () => [...document.querySelectorAll('[data-testid=day]')].every(section => section.querySelector('[data-testid=block]'));

export function journalFeed() {
    let observer;
    let sentinel;
    let loading = false;

    return {
        days: [{ ...pageHeading(new Date()), today: true }],
        selectedDay: parseRoute(location.hash).day,
        exhausted: false,

        init() {
            onRoute(() => this.follow());
        },

        watch(element) {
            sentinel = element;
        },

        // Today's page has its blocks on screen, so the sentinel's position is real: no batch loads above an empty page.
        start() {
            if (observer) return;
            observer = new IntersectionObserver(entries => {
                if (entries.some(entry => entry.isIntersecting)) this.loadMore();
            }, { rootMargin: '200px' });
            observer.observe(sentinel);
            this.follow();
        },

        // A link to a day (#/journal/YYYY-MM-DD) loads the days down to it and scrolls there.
        async follow() {
            const { day, block } = parseRoute(location.hash);
            this.selectedDay = day;
            if (!observer || !day) return;
            const visible = () => document.querySelector(`[data-testid=day][data-title="${day}"]`)?.offsetParent != null;
            while (loading) await pause(20);
            if (!this.days.some(shown => shown.title === day)) await this.loadMore(day);
            await this.$nextTick();
            window.dispatchEvent(new CustomEvent('expand-day', { detail: day }));
            await this.$nextTick();
            // Days above the target fill in after they are inserted, which pushes it down: scroll once they have, unless
            // the person has already scrolled.
            if (await scrolledWhileWaiting(() => settled() && visible(), 2000)) return;
            document.querySelector(`[data-testid=day][data-title="${day}"]`)?.scrollIntoView();
            if (block) window.dispatchEvent(new CustomEvent('focus-block', { detail: { day, block } }));
        },

        async loadMore(through = null) {
            if (loading || (this.exhausted && !through)) return;
            loading = true;
            try {
                const today = this.days[0].title;
                const last = this.days[this.days.length - 1].title;
                const earlier = await journalTitlesBefore(today);
                if (through) {
                    // A picked day may have no page yet, and may fall between days already shown.
                    const shown = new Set(this.days.map(day => day.title));
                    const titles = nextDays([...earlier, through].filter(title => title >= through && !shown.has(title)), today, Infinity);
                    this.days = [...this.days, ...titles.map(dayHeading)].sort((a, b) => (a.title < b.title ? 1 : -1));
                } else {
                    const titles = nextDays(earlier, last, BATCH);
                    if (titles.length === 0) this.exhausted = true;
                    else this.days.push(...titles.map(dayHeading));
                }
            } finally {
                loading = false;
            }
            // The sentinel may still be in view after a batch; observing again reports that.
            observer.unobserve(sentinel);
            observer.observe(sentinel);
        },
    };
}
