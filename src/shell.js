import { parseRoute } from './route.js';
import { pageKind } from './records.js';

const isFuture = route => route.screen === 'page' && pageKind(route.title) === 'future';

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

        init() {
            onRoute(route => {
                const { screen } = route;
                // A focused block flushes on blur; a hidden textarea may not report one.
                // Opening another page keeps the Page screen showing, but its focused block still has to flush.
                if (screen !== this.screen || screen === 'page') document.activeElement?.blur();
                this.screen = screen;
                this.future = isFuture(route);
            });
        },
    };
}
