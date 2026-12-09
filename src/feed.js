import { journalTitlesBefore } from './store.js';
import { pageHeading } from './editor.js';
import { nextDays, dayHeading } from './days.js';

const BATCH = 7;

// The Journal screen: today's page, then earlier days loaded in batches as the sentinel nears the viewport.
export function journalFeed() {
    let observer;
    let sentinel;
    let loading = false;

    return {
        days: [{ ...pageHeading(new Date()), today: true }],
        exhausted: false,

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
        },

        async loadMore() {
            if (loading || this.exhausted) return;
            loading = true;
            try {
                const today = this.days[0].title;
                const last = this.days[this.days.length - 1].title;
                const titles = nextDays(await journalTitlesBefore(today), last, BATCH);
                if (titles.length === 0) this.exhausted = true;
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
