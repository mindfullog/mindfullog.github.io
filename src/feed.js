import { journalTitlesBefore } from './store.js';
import { pageHeading } from './editor.js';
import { nextDays, dayHeading } from './days.js';
import { parseRoute } from './route.js';

const BATCH = 7;

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

export function journalFeed() {
    let observer;
    let sentinel;
    let loading = false;

    return {
        days: [{ ...pageHeading(new Date()), today: true }],
        exhausted: false,

        init() {
            window.addEventListener('hashchange', () => this.follow());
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
            const { day } = parseRoute(location.hash);
            if (!observer || !day) return;
            while (loading) await pause(20);
            if (!this.days.some(shown => shown.title === day)) await this.loadMore(day);
            await this.$nextTick();
            // Days above the target fill in after they are inserted, which pushes it down; keep it in view until they have.
            for (let i = 0; i < 40; i++) {
                document.querySelector(`[data-testid=day][data-title="${day}"]`)?.scrollIntoView();
                const settled = [...document.querySelectorAll('[data-testid=day]')].every(section => section.querySelector('[data-testid=block]'));
                if (settled) break;
                await pause(50);
            }
        },

        async loadMore(through = null) {
            if (loading || this.exhausted) return;
            loading = true;
            try {
                const today = this.days[0].title;
                const last = this.days[this.days.length - 1].title;
                const earlier = await journalTitlesBefore(today);
                const titles = nextDays(through ? earlier.filter(title => title >= through) : earlier, last, through ? Infinity : BATCH);
                if (titles.length === 0 && !through) this.exhausted = true;
                else this.days.push(...titles.map(dayHeading));
            } finally {
                loading = false;
            }
            // The sentinel may still be in view after a batch; observing again reports that.
            observer.unobserve(sentinel);
            observer.observe(sentinel);
        },
    };
}
