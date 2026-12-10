import { allRecords, blocksOfPage, getRecord } from './store.js';
import { calendarEvents, eventText, rescheduleText } from './views.js';
import { parseRoute } from './route.js';
import { toDay } from './recurrence.js';
import { pad, displayDate } from './dates.js';
import { onRoute } from './shell.js';
import { getClock, ensurePage, writer, commit, sync } from './session.js';
import { newBlock, editRecord, orderBetween, pageId, journalTitle } from './records.js';

const PHONE = '(max-width: 599px)';

const meridiem = time => {
    const [hours, minutes] = time.split(':').map(Number);
    return `${hours % 12 || 12}:${pad(minutes)} ${hours < 12 ? 'AM' : 'PM'}`;
};

const clockTime = (date, allDay) => (allDay ? null : `${pad(date.getHours())}:${pad(date.getMinutes())}`);

// Writes one block change as an undo step and shows it on the other screens.
async function write(before, makeAfter) {
    const clock = await getClock(before ? [before] : []);
    const save = writer(failing => {
        if (failing) window.dispatchEvent(new CustomEvent('toast', { detail: { message: 'Could not save the event.' } }));
    });
    const after = await makeAfter(clock, save);
    commit(save, [[before, after]]);
    sync([after], null);
}

// A new event goes last among the top-level blocks of today's page, like one typed there.
function createEvent(text) {
    return write(undefined, async (clock, save) => {
        const title = journalTitle(new Date());
        await ensurePage(title, clock, save);
        const last = (await blocksOfPage(pageId(title))).filter(block => !block.deleted && block.data.parentId === null).map(block => block.data.order).sort().pop() ?? null;
        return newBlock({ pageId: pageId(title), parentId: null, order: orderBetween(last, null), text, createdAt: new Date().toISOString() }, clock.tick());
    });
}

// `newText(before)` is the block's new text. A move sets the date in the text, so it drops any `dateOverride`.
async function editEvent(id, newText, { moved = false } = {}) {
    const before = await getRecord(id);
    if (!before || before.deleted) return;
    await write(before, async clock => {
        const after = editRecord(before, { text: newText(before) }, clock.tick());
        if (moved) delete after.data.dateOverride;
        return after;
    });
}

// Day, week and month views of the event blocks, drawn by FullCalendar (loaded by a script tag in index.html). The events
// are read from IndexedDB each time the screen opens, so what was just typed on the Journal is there. An empty slot creates
// an event, an event opens an editor for its block's text, and a single event can be dragged to another day or time.
export function calendarScreen() {
    let calendar;

    return {
        draft: null,
        text: '',

        init() {
            const open = ({ screen }) => {
                if (screen === 'calendar') this.open();
            };
            onRoute(open);
            open(parseRoute(location.hash));
        },

        edit(draft, text) {
            this.draft = draft;
            this.text = text;
            this.$nextTick(() => this.$refs.draftField.focus());
        },

        cancel() {
            this.draft = null;
        },

        async save() {
            const { draft } = this;
            const text = this.text.trim();
            this.cancel();
            if (!draft || text === '') return;
            if (draft.blockId) {
                if (text === draft.text) return;
                await editEvent(draft.blockId, () => text);
            } else {
                await createEvent(eventText(text, draft.day, draft.time));
            }
            calendar.refetchEvents();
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
                locale: 'en-IN',
                dayHeaderFormat: { weekday: 'short', day: '2-digit', month: '2-digit', omitCommas: true },
                headerToolbar: { left: 'today prev,next', center: 'title', right: 'timeGridDay,timeGridWeek,dayGridMonth' },
                buttonText: { today: 'Today', day: 'Day', week: 'Week', month: 'Month' },
                height: 'auto',
                scrollTime: '07:00:00',
                nowIndicator: true,
                dayMaxEvents: 3,
                eventTimeFormat: { hour: 'numeric', minute: '2-digit', meridiem: 'short', hour12: true },
                slotLabelFormat: { hour: 'numeric', minute: '2-digit', meridiem: 'short', hour12: true },
                editable: true,
                eventDurationEditable: false,
                events: async ({ start, end }, success, failure) => {
                    try {
                        const [blocks, pages] = await Promise.all([allRecords('block'), allRecords('page')]);
                        const last = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1);
                        success(calendarEvents(blocks, pages, new Date(), { from: toDay(start), to: toDay(last) }));
                    } catch (error) {
                        failure(error);
                    }
                },
                dateClick: ({ date, allDay, jsEvent }) => {
                    // After a tap, the browser's emulated mouse events would land on the editor and take its focus.
                    if (jsEvent.cancelable) jsEvent.preventDefault();
                    const day = toDay(date);
                    const time = clockTime(date, allDay);
                    this.edit({ label: 'New event', when: time ? `${displayDate(day)} ${meridiem(time)}` : displayDate(day), day, time }, '');
                },
                eventClick: async ({ event, jsEvent }) => {
                    jsEvent.preventDefault();
                    const record = await getRecord(event.extendedProps.blockId);
                    if (!record || record.deleted) return;
                    this.edit({ label: 'Edit event', blockId: record.id, text: record.data.text, href: event.extendedProps.href }, record.data.text);
                },
                eventDrop: async ({ event, revert }) => {
                    const day = toDay(event.start);
                    const time = clockTime(event.start, event.allDay);
                    try {
                        await editEvent(event.extendedProps.blockId, before => rescheduleText(before.data.text, before.data.createdAt, day, time, before.data.dateOverride), { moved: true });
                        calendar.refetchEvents();
                    } catch {
                        revert();
                    }
                },
            });
            calendar.render();
            // FullCalendar lays itself out against the size it measures; a render while the screen is hidden measures
            // nothing, so it lays itself out again once the grid has a size.
            new ResizeObserver(() => calendar.updateSize()).observe(this.$refs.grid);
        },
    };
}
