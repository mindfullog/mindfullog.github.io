import { parseRoute } from './route.js';

// Owns which screen is showing. Every screen stays in the document and is hidden, so the Journal keeps its
// state and unsaved focus while Tasks is open.
export function shell() {
    return {
        screen: parseRoute(location.hash).screen,

        init() {
            window.addEventListener('hashchange', () => {
                const { screen } = parseRoute(location.hash);
                // A focused block flushes on blur; a hidden textarea may not report one.
                if (screen !== this.screen) document.activeElement?.blur();
                this.screen = screen;
            });
        },
    };
}
