import { allRecords } from './store.js';
import { linkAudit } from './audit.js';
import { titleHref } from './route.js';

export function auditOverlay() {
    return {
        open: false,
        orphans: [],
        emptyLinks: [],
        suggestions: [],
        href: titleHref,

        async show() {
            const { orphans, emptyLinks, suggestions } = linkAudit(await allRecords());
            Object.assign(this, { orphans, emptyLinks, suggestions, open: true });
            this.$nextTick(() => this.$refs.close.focus());
        },

        hide() {
            this.open = false;
        },
    };
}
