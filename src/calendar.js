import { allRecords } from './store.js';
import { calendarEvents } from './views.js';
import { parseRoute } from './route.js';
import { pad } from './dates.js';
import { onRoute } from './shell.js';

const PHONE = '(max-width: 599px)';
const dayOf = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// A read-only day, week and month view of the event blocks, drawn by FullCalendar (loaded by a script tag in index.html).
// The events are read from IndexedDB each time the screen opens, so what was just typed on the Journal is there.
export function calendarScreen() {
    let calendar;

    return {
        init() {
            const open = ({ screen }) => {
                if (screen === 'calendar') this.open();
            };
            onRoute(open);
            open(parseRoute(location.hash));
        },

        async open() {
            // The element is hidden until the screen shows, and FullCalendar cannot measure a hidden element.
            await this.$nextTick();
            if (calendar) {
                calendar.refetchEvents();
                calendar.updateSize();
                return;
            }
            calendar = new window.FullCalendar.Calendar(this.$refs.grid, {
                initialView: window.matchMedia(PHONE).matches ? 'timeGridDay' : 'timeGridWeek',
                headerToolbar: { left: 'today prev,next', center: 'title', right: 'timeGridDay,timeGridWeek,dayGridMonth' },
                buttonText: { today: 'Today', day: 'Day', week: 'Week', month: 'Month' },
                height: 'auto',
                scrollTime: '07:00:00',
                nowIndicator: true,
                dayMaxEvents: 3,
                eventTimeFormat: { hour: '2-digit', minute: '2-digit', hour12: false },
                slotLabelFormat: { hour: '2-digit', minute: '2-digit', hour12: false },
                events: async ({ start, end }, success, failure) => {
                    try {
                        const [blocks, pages] = await Promise.all([allRecords('block'), allRecords('page')]);
                        const last = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1);
                        success(calendarEvents(blocks, pages, new Date(), { from: dayOf(start), to: dayOf(last) }));
                    } catch (error) {
                        failure(error);
                    }
                },
                eventClick: ({ event, jsEvent }) => {
                    jsEvent.preventDefault();
                    location.hash = event.extendedProps.href;
                },
            });
            calendar.render();
        },
    };
}
