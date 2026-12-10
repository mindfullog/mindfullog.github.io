import { allRecords } from './store.js';
import { reviewStats, reviewRange } from './review.js';
import { toDay } from './recurrence.js';

export function reviewOverlay() {
    return {
        open: false,
        title: '',
        stats: null,

        async show({ kind }) {
            const today = toDay(new Date());
            const range = reviewRange(kind, today);
            this.stats = reviewStats(await allRecords(), { ...range, today });
            this.title = `Review ${kind}: ${range.from} to ${range.to}`;
            this.open = true;
            this.$nextTick(() => this.$refs.close.focus());
        },

        hide() {
            this.open = false;
        },
    };
}
