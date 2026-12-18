import { parseRoute } from './route.js';
import { pageKind, journalTitle } from './records.js';

const isFuture = route => route.screen === 'page' && pageKind(route.title) === 'future';

const dayOf = route => route.day ?? (route.screen === 'page' && pageKind(route.title) === 'journal' ? route.title : null);

const listeners = [];

// The one hashchange listener of the app: every screen that follows the route registers here and is called with the new route.
export function onRoute(listener) {
    if (listeners.length === 0) {
        window.addEventListener('hashchange', () => {
            const route = parseRoute(location.hash);
            listeners.forEach(notify => notify(route));
        });
    }
    listeners.push(listener);
}

// Owns which screen is showing. Every screen stays in the document and is hidden, so the Journal keeps its
// state and unsaved focus while Tasks is open.
export function shell() {
    return {
        screen: parseRoute(location.hash).screen,
        future: isFuture(parseRoute(location.hash)),
        pendingNewPage: false,
        sidebarHidden: localStorage.getItem('sidebar-hidden') === 'true',
        // The day the date picker shows: the day open in the Journal or as a page, else today.
        pickedDay: dayOf(parseRoute(location.hash)) ?? journalTitle(new Date()),

        // A past day opens in the Journal feed, a future day as its page (parseRoute decides).
        goToDay(value) {
            if (/^\d{4}-\d{2}-\d{2}$/.test(value)) location.hash = `#/journal/${value}`;
        },

        goToday() {
            this.pickedDay = journalTitle(new Date());
            if (location.hash !== '#/') location.hash = '#/';
            window.scrollTo(0, 0);
        },

        // Opens today's Journal and asks today's page to append a block holding `text` (see NEW_ENTRY in shortcuts.js).
        newEntry({ text }) {
            this.goToday();
            window.dispatchEvent(new CustomEvent('append-entry', { detail: { text } }));
        },

        // Opens the Pages screen and activates the New Page input (see NEW_PAGE in shortcuts.js).
        newPage() {
            if (location.hash === '#/pages') {
                window.dispatchEvent(new CustomEvent('open-new-page'));
            } else {
                this.pendingNewPage = true;
                location.hash = '#/pages';
            }
        },

        applySidebar() {
            document.documentElement.classList.toggle('sidebar-hidden', this.sidebarHidden);
        },

        toggleSidebar() {
            this.sidebarHidden = !this.sidebarHidden;
            localStorage.setItem('sidebar-hidden', String(this.sidebarHidden));
            this.applySidebar();
        },

        init() {
            this.applySidebar();
            onRoute(route => {
                const { screen } = route;
                // A focused block flushes on blur; a hidden textarea may not report one.
                // Opening another page keeps the Page screen showing, but its focused block still has to flush.
                if (screen !== this.screen || screen === 'page') document.activeElement?.blur();
                this.screen = screen;
                this.future = isFuture(route);
                this.pickedDay = dayOf(route) ?? journalTitle(new Date());
                if (screen === 'pages' && this.pendingNewPage) {
                    this.pendingNewPage = false;
                    this.$nextTick(() => window.dispatchEvent(new CustomEvent('open-new-page')));
                }
            });
        },
    };
}
