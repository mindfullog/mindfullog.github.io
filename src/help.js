import { onRoute } from './shell.js';
import { parseRoute } from './route.js';
import { helpGroups, inBlockKeys } from './shortcuts.js';

// The sections of the Help screen (SPEC §8.16), in table-of-contents order. Each one is an element `#help-<id>` in index.html.
export const SECTIONS = [
    { id: 'getting-started', title: 'Getting started' },
    { id: 'signifiers', title: 'Signifiers' },
    { id: 'slash-commands', title: 'Slash commands' },
    { id: 'dates', title: 'Dates and recurrence' },
    { id: 'tasks', title: 'Tasks' },
    { id: 'pages', title: 'Pages and links' },
    { id: 'future-calendar-habits', title: 'Future Log, Calendar, Habits' },
    { id: 'timers', title: 'Timers' },
    { id: 'migration', title: 'Migration and review' },
    { id: 'sync', title: 'Sync, devices and export' },
    { id: 'shortcuts', title: 'Keyboard shortcuts' },
];

export const isSection = id => SECTIONS.some(section => section.id === id);

export const helpHref = id => (id ? `#/help/${id}` : '#/help');

export function helpScreen() {
    return {
        sections: SECTIONS,
        current: null,

        get groups() {
            return helpGroups(navigator.platform);
        },

        get inBlock() {
            return `${inBlockKeys('n t', this.$store.shortcutLeader.value)} (new task)`;
        },

        init() {
            const open = route => {
                if (route.screen === 'help') this.show(route.section);
            };
            onRoute(open);
            open(parseRoute(location.hash));
        },

        // Runs after the shell has shown the screen, since a hidden section has no position to scroll to.
        show(section) {
            this.current = section;
            requestAnimationFrame(() => {
                const target = section && document.getElementById(`help-${section}`);
                if (target) {
                    target.scrollIntoView({ block: 'start' });
                    // Focus follows, so a keyboard user (or one coming from the ? overlay) continues from the section.
                    target.tabIndex = -1;
                    target.focus({ preventScroll: true });
                }
                else window.scrollTo(0, 0);
            });
        },

        // A link to the section already in the hash fires no hashchange, so it scrolls here.
        jump(id) {
            if (location.hash === helpHref(id)) this.show(id);
        },
    };
}
