import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterTasks } from '../src/markers.js';
import { buildTree } from '../src/outline.js';
import { openTasks, taskChildren, groupTasks, linkedReferences, namespaceChildren, scheduledOn, calendarEvents, futureLog, eventText, rescheduleText } from '../src/views.js';

const CREATED = new Date(2026, 11, 9, 10, 0).toISOString();
let tick = 0;
const hlc = () => `${String(1000 + ++tick).padStart(13, '0')}-0000-dev`;
const page = (title, kind = 'journal', deleted = false) => ({ id: `page:${title.toLowerCase()}`, type: 'page', hlc: hlc(), deleted, data: deleted ? {} : { title, kind, createdAt: '2026-06-15T09:00:00.000Z' } });
const block = (id, pageTitle, text, order = 'b', parentId = null, deleted = false) => ({
    id,
    type: 'block',
    hlc: hlc(),
    deleted,
    data: deleted ? {} : { pageId: `page:${pageTitle.toLowerCase()}`, parentId, order, text, createdAt: CREATED },
});
const ids = items => items.map(item => item.block.id);

test('openTasks includes blocks whose signifier is "." and no other', () => {
    const blocks = [
        block('task', '2026-06-15', '. buy milk', 'b'),
        block('note', '2026-06-15', 'a thought', 'c'),
        block('forced', '2026-06-15', '- . not a task', 'd'),
        block('done', '2026-06-15', 'x buy bread', 'e'),
        block('moved', '2026-06-15', '> later', 'f'),
        block('cancelled', '2026-06-15', '~ nope', 'g'),
        block('event', '2026-06-15', 'o party', 'h'),
        block('idea', '2026-06-15', '! idea', 'i'),
        block('star', '2026-06-15', '* . call bank', 'j'),
    ];
    assert.deepEqual(ids(openTasks(blocks, [page('2026-06-15')])), ['task', 'star']);
});

test('openTasks pairs each task with the page it lives on', () => {
    const journal = page('2026-06-15');
    const [item] = openTasks([block('t', '2026-06-15', '. a')], [journal]);
    assert.equal(item.block.id, 't');
    assert.equal(item.page, journal);
});

test('openTasks includes sub-tasks under any parent, in outline order', () => {
    const blocks = [
        block('after', '2026-06-15', '. last', 'd'),
        block('child', '2026-06-15', '. child', 'b', 'parent'),
        block('note-child', '2026-06-15', 'plain', 'c', 'parent'),
        block('grandchild', '2026-06-15', '. grandchild', 'b', 'child'),
        block('parent', '2026-06-15', 'project', 'b'),
        block('sibling-task', '2026-06-15', '. sibling', 'c'),
        block('under-note', '2026-06-15', '. under note', 'b', 'note-child'),
    ];
    assert.deepEqual(ids(openTasks(blocks, [page('2026-06-15')])), ['child', 'grandchild', 'under-note', 'sibling-task', 'after']);
});

test('openTasks leaves out deleted blocks and blocks on deleted or unknown pages', () => {
    const blocks = [
        block('live', '2026-06-15', '. live'),
        block('gone', '2026-06-15', '. gone', 'c', null, true),
        block('on-dead', '2026-06-14', '. on dead page'),
        block('orphan', '2026-06-13', '. no page record'),
    ];
    const pages = [page('2026-06-15'), page('2026-06-14', 'journal', true)];
    assert.deepEqual(ids(openTasks(blocks, pages)), ['live']);
});

test('openTasks lists journal days newest first, then the other pages by title', () => {
    const blocks = [
        block('older', '2026-06-10', '. older'),
        block('zeta', 'Zeta', '. zeta'),
        block('newer', '2026-06-15', '. newer'),
        block('alpha', 'alpha', '. alpha'),
        block('month', '2026-06', '. month'),
    ];
    const pages = [page('2026-06-10'), page('Zeta', 'named'), page('2026-06-15'), page('alpha', 'named'), page('2026-06', 'month')];
    assert.deepEqual(ids(openTasks(blocks, pages)), ['newer', 'older', 'month', 'alpha', 'zeta']);
});

test('openTasks keeps outline order within each page', () => {
    const blocks = [
        block('b2', '2026-06-15', '. two', 'c'),
        block('a1', '2026-06-14', '. one', 'b'),
        block('b1', '2026-06-15', '. one', 'b'),
        block('a2', '2026-06-14', '. two', 'c'),
    ];
    assert.deepEqual(ids(openTasks(blocks, [page('2026-06-14'), page('2026-06-15')])), ['b1', 'b2', 'a1', 'a2']);
});

test('openTasks keeps a block named in `keep` even when it is no longer an open task', () => {
    const blocks = [
        block('a', '2026-06-15', '. first', 'b'),
        block('b', '2026-06-15', 'x second', 'c'),
        block('c', '2026-06-15', 'x third', 'd'),
    ];
    assert.deepEqual(ids(openTasks(blocks, [page('2026-06-15')], 'b')), ['a', 'b']);
});

test('openTasks does not keep a deleted block named in `keep`', () => {
    const blocks = [block('a', '2026-06-15', '. first', 'b'), block('gone', '2026-06-15', '', 'c', null, true)];
    assert.deepEqual(ids(openTasks(blocks, [page('2026-06-15')], 'gone')), ['a']);
});

const sources = groups => groups.map(group => [group.page.data.title, group.blocks.map(item => item.id)]);

test('linkedReferences groups the blocks on other pages that link the page, by source page' , () => {
    const pages = [page('2026-06-15'), page('Reading/Books', 'named'), page('idea', 'named'), page('2026-06-14')];
    const blocks = [
        block('a', '2026-06-15', 'Dune [[reading/books]]', 'c'),
        block('b', '2026-06-15', 'plain', 'd'),
        block('c', '2026-06-15', '. read #[[Reading/Books]]', 'b'),
        block('d', '2026-06-14', 'x [[READING/books]]', 'b'),
        block('e', '2026-06-14', 'other [[idea]]', 'c'),
        block('self', 'Reading/Books', 'see [[reading/books]]', 'b'),
    ];
    assert.deepEqual(sources(linkedReferences(blocks, pages, 'page:reading/books')), [['2026-06-15', ['c', 'a']], ['2026-06-14', ['d']]]);
    assert.deepEqual(sources(linkedReferences(blocks, pages, 'page:idea')), [['2026-06-14', ['e']]]);
    assert.deepEqual(linkedReferences(blocks, pages, 'page:nothing'), []);
});

test('namespaceChildren lists the direct child pages of a namespace, not grandchildren, other namespaces or tombstones', () => {
    const pages = [
        page('Reading/Books', 'named'),
        page('reading/articles', 'named'),
        page('reading/books/fiction', 'named'),
        page('reading/gone', 'named', true),
        page('readings/other', 'named'),
        page('reading', 'named'),
        page('2026-06-15'),
    ];
    const titles = children => children.map(child => child.title);
    assert.deepEqual(titles(namespaceChildren(pages, 'READING')), ['reading/articles', 'Reading/Books']);
    assert.deepEqual(titles(namespaceChildren(pages, 'reading/books')), ['reading/books/fiction']);
    assert.deepEqual(namespaceChildren(pages, 'idea'), []);
});

test('namespaceChildren lists the segment of a deeper page whose own parent page does not exist', () => {
    const pages = [page('reading/books/fiction', 'named'), page('Reading/Books/Poetry', 'named'), page('reading/zines/old', 'named', true)];
    assert.deepEqual(namespaceChildren(pages, 'reading'), [{ id: 'page:reading/books', title: 'reading/books' }]);
    assert.deepEqual(namespaceChildren(pages, 'reading/books').map(child => child.title), ['reading/books/fiction', 'Reading/Books/Poetry']);
});

test('namespaceChildren names an implicit child by the case its pages write, and prefers the page itself when it exists', () => {
    const pages = [page('Reading/Books/Fiction', 'named'), page('reading/books', 'named')];
    assert.deepEqual(namespaceChildren(pages, 'reading'), [{ id: 'page:reading/books', title: 'reading/books' }]);
    assert.deepEqual(namespaceChildren([pages[0]], 'reading'), [{ id: 'page:reading/books', title: 'Reading/Books' }]);
});

test('linkedReferences ignores deleted blocks and blocks on deleted pages, and finds tags by their page id', () => {
    const pages = [page('2026-06-15'), page('2026-06-14', 'journal', true)];
    const blocks = [
        block('live', '2026-06-15', 'a #Idea', 'b'),
        block('gone', '2026-06-15', '', 'c', null, true),
        block('orphan', '2026-06-14', 'b #idea', 'b'),
    ];
    assert.deepEqual(sources(linkedReferences(blocks, pages, 'page:idea')), [['2026-06-15', ['live']]]);
});

const subtreeOf = (groups, id) => groups[0].subtrees.get(id).shown.map(entry => [entry.block.id, entry.depth, entry.hasChildren]);

test('linkedReferences gives each linking block its subtree, in outline order, links or not', () => {
    const pages = [page('2026-06-15'), page('reading', 'named')];
    const blocks = [
        block('p', '2026-06-15', 'read #reading', 'b'),
        block('c', '2026-06-15', 'chapter 3', 'b', 'p'),
        block('g', '2026-06-15', 'notes', 'b', 'c'),
        block('d', '2026-06-15', 'chapter 4', 'c', 'p'),
        block('other', '2026-06-15', 'elsewhere', 'c'),
    ];
    const groups = linkedReferences(blocks, pages, 'page:reading');
    assert.deepEqual(groups[0].blocks.map(item => item.id), ['p']);
    assert.deepEqual(subtreeOf(groups, 'p'), [['c', 0, true], ['g', 1, false], ['d', 0, false]]);
    assert.equal(groups[0].subtrees.get('p').count, 3);
});

test('linkedReferences hides the descendants of a block the folds have folded, and all of them for a folded linking block', () => {
    const pages = [page('2026-06-15'), page('reading', 'named')];
    const blocks = [
        block('p', '2026-06-15', 'read #reading', 'b'),
        block('c', '2026-06-15', 'chapter 3', 'b', 'p'),
        block('g', '2026-06-15', 'notes', 'b', 'c'),
        block('d', '2026-06-15', 'chapter 4', 'c', 'p'),
    ];
    assert.deepEqual(subtreeOf(linkedReferences(blocks, pages, 'page:reading', { c: true }), 'p'), [['c', 0, true], ['d', 0, false]]);
    const folded = linkedReferences(blocks, pages, 'page:reading', { p: true });
    assert.deepEqual(subtreeOf(folded, 'p'), []);
    assert.equal(folded[0].subtrees.get('p').count, 3);
});

test('linkedReferences does not list a child as a reference only because its parent links the page, and ignores deleted children', () => {
    const pages = [page('2026-06-15'), page('reading', 'named')];
    const blocks = [
        block('p', '2026-06-15', 'read #reading', 'b'),
        block('c', '2026-06-15', 'chapter 3', 'b', 'p'),
        block('gone', '2026-06-15', '', 'c', 'p', true),
    ];
    const groups = linkedReferences(blocks, pages, 'page:reading');
    assert.deepEqual(groups[0].blocks.map(item => item.id), ['p']);
    assert.deepEqual(subtreeOf(groups, 'p'), [['c', 0, false]]);
});

test('linkedReferences lists only the topmost linking block of a chain, whatever lies between', () => {
    const pages = [page('2026-06-15'), page('reading', 'named'), page('books', 'named')];
    const blocks = [
        block('p', '2026-06-15', 'read #reading', 'b'),
        block('m', '2026-06-15', 'middle', 'b', 'p'),
        block('c', '2026-06-15', 'again #reading and #books', 'b', 'm'),
        block('s', '2026-06-15', 'sibling #reading', 'c'),
    ];
    const groups = linkedReferences(blocks, pages, 'page:reading');
    assert.deepEqual(groups[0].blocks.map(item => item.id), ['p', 's']);
    assert.deepEqual(subtreeOf(groups, 'p').map(([id]) => id), ['m', 'c']);
    assert.deepEqual(linkedReferences(blocks, pages, 'page:books')[0].blocks.map(item => item.id), ['c']);
});

test('linkedReferences does not suppress a block because its ancestor was deleted', () => {
    const pages = [page('2026-06-15'), page('reading', 'named')];
    const blocks = [
        block('p', '2026-06-15', 'read #reading', 'b', null, true),
        block('c', '2026-06-15', 'again #reading', 'b', 'p'),
    ];
    assert.deepEqual(linkedReferences(blocks, pages, 'page:reading')[0].blocks.map(item => item.id), ['c']);
});

const REF = new Date(2026, 11, 9, 10, 0);
const scheduled = (blocks, pages, title, keep) => scheduledOn(blocks, pages, title, REF, keep).map(item => item.block.id);

test('scheduledOn lists blocks of other pages dated that day', () => {
    const blocks = [
        block('dentist', '2026-12-09', 'o 2026-12-11 dentist', 'b'),
        block('later', '2026-12-09', '. 2026-12-12 other day', 'c'),
        block('plain', '2026-12-09', 'no date', 'd'),
        block('note', '2026-12-09', '- 2026-12-11 forced note', 'e'),
        block('gone', '2026-12-09', '. 2026-12-11 deleted', 'f', null, true),
    ];
    const pages = [page('2026-12-09'), page('2026-12-11')];
    assert.deepEqual(scheduled(blocks, pages, '2026-12-11'), ['dentist']);
});

test('scheduledOn leaves out blocks on the day itself and blocks on deleted pages', () => {
    const blocks = [
        block('own', '2026-12-11', '. 2026-12-11 own', 'b'),
        block('away', '2026-12-09', '. 2026-12-11 from a deleted page', 'b'),
    ];
    const pages = [page('2026-12-11'), page('2026-12-09', 'journal', true)];
    assert.deepEqual(scheduled(blocks, pages, '2026-12-11'), []);
});

test('scheduledOn does not list month or year dates on a day', () => {
    const blocks = [
        block('month', '2026-12-09', '. 2026-12 someday', 'b'),
        block('year', '2026-12-09', '. 2026 sometime', 'c'),
        block('day', '2026-12-09', '. 2026-12-11 exact', 'd'),
    ];
    const pages = [page('2026-12-09')];
    assert.deepEqual(scheduled(blocks, pages, '2026-12-11'), ['day']);
    assert.deepEqual(scheduled(blocks, pages, '2026-12'), ['month']);
});

test('scheduledOn honours a date override', () => {
    const moved = block('moved', '2026-12-09', '. 2026-12-11 moved', 'b');
    moved.data.dateOverride = '2026-12-14';
    const dropped = block('dropped', '2026-12-09', '. 2026-12-11 dropped', 'c');
    dropped.data.dateOverride = false;
    const pages = [page('2026-12-09')];
    assert.deepEqual(scheduled([moved, dropped], pages, '2026-12-11'), []);
    assert.deepEqual(scheduled([moved, dropped], pages, '2026-12-14'), ['moved']);
});

test('scheduledOn orders by time, then journal days newest first, then outline order', () => {
    const blocks = [
        block('late', '2026-12-08', 'o 2026-12-11 15:00 late', 'b'),
        block('named', 'ideas', '. 2026-12-11 named', 'b'),
        block('older', '2026-12-07', '. 2026-12-11 older', 'b'),
        block('newer-2', '2026-12-08', '. 2026-12-11 second', 'c'),
        block('early', '2026-12-08', 'o 2026-12-11 08:30 early', 'd'),
        block('newer-1', '2026-12-08', '. 2026-12-11 first', 'a'),
    ];
    const pages = [page('2026-12-07'), page('2026-12-08'), page('ideas', 'named')];
    assert.deepEqual(scheduled(blocks, pages, '2026-12-11'), ['newer-1', 'newer-2', 'older', 'named', 'early', 'late']);
});

test('scheduledOn keeps the block being edited even when its text no longer fits', () => {
    const blocks = [block('edited', '2026-12-09', '. edited', 'b')];
    const pages = [page('2026-12-09')];
    assert.deepEqual(scheduled(blocks, pages, '2026-12-11'), []);
    assert.deepEqual(scheduled(blocks, pages, '2026-12-11', 'edited'), ['edited']);
});

const withData = (record, extra) => ({ ...record, data: { ...record.data, ...extra } });
const shownEvents = list => list.map(({ id, title, start, allDay }) => ({ id, title, start, allDay }));

test('calendarEvents gives a dated event with a time as a timed event, and without a time as an all-day one', () => {
    const pages = [page('2026-12-09')];
    const blocks = [block('timed', '2026-12-09', 'o fri 14:30 dentist'), block('allday', '2026-12-09', 'o 2026 Dec 24 party', 'c')];
    assert.deepEqual(shownEvents(calendarEvents(blocks, pages, REF)), [
        { id: 'timed', title: 'dentist', start: '2026-12-11T14:30', allDay: false },
        { id: 'allday', title: 'party', start: '2026-12-24', allDay: true },
    ]);
});

test('calendarEvents puts an undated event on the day of its journal page, with its time when it has one', () => {
    const pages = [page('2026-12-03')];
    const blocks = [block('plain', '2026-12-03', 'o standup'), block('clock', '2026-12-03', 'o 09:15 school run', 'c')];
    assert.deepEqual(shownEvents(calendarEvents(blocks, pages, REF)), [
        { id: 'plain', title: 'standup', start: '2026-12-03', allDay: true },
        { id: 'clock', title: 'school run', start: '2026-12-03T09:15', allDay: false },
    ]);
});

test('calendarEvents leaves out an undated event on a page that is not a journal day', () => {
    const pages = [page('Trips', 'named'), page('2026-12', 'month')];
    const blocks = [block('a', 'Trips', 'o pack'), block('b', '2026-12', 'o 10:00 review', 'c'), block('c', 'Trips', 'o 2026 Dec 20 flight', 'd')];
    assert.deepEqual(shownEvents(calendarEvents(blocks, pages, REF)), [{ id: 'c', title: 'flight', start: '2026-12-20', allDay: true }]);
});

test('calendarEvents leaves out notes, undated tasks, deleted blocks and blocks on deleted pages', () => {
    const pages = [page('2026-12-09'), page('2026-12-08', 'journal', true)];
    const blocks = [
        block('task', '2026-12-09', '. dentist'),
        block('note', '2026-12-09', 'fri 14:30 dentist', 'c'),
        block('done', '2026-12-09', 'x party', 'd'),
        block('gone', '2026-12-09', '', 'e', null, true),
        block('on-dead', '2026-12-08', 'o party'),
        block('event', '2026-12-09', 'o party', 'f'),
    ];
    assert.deepEqual(calendarEvents(blocks, pages, REF).map(event => event.id), ['event']);
});

test('calendarEvents shows tasks, scheduled tasks and ideas dated on a day, marked by kind, and not migrated ones or a month', () => {
    const pages = [page('2026-12-09')];
    const blocks = [
        block('task', '2026-12-09', '. fri pay rent'),
        block('scheduled', '2026-12-09', '< 2026-12-14 10:30 call bank', 'b'),
        block('done', '2026-12-09', 'x 2026-12-10 file taxes', 'c'),
        block('migrated', '2026-12-09', '> 2026-12-10 moved on', 'd'),
        block('month', '2026-12-09', '. 2027 Mar renew passport', 'e'),
        block('undated', '2026-12-09', '! an idea', 'f'),
        block('timed-task', '2026-12-09', '.  tomorrow 2pm call doctor', 'g'),
        block('untimed', '2026-12-09', '< 2026-12-16 book tickets', 'h'),
    ];
    assert.deepEqual(calendarEvents(blocks, pages, REF).map(({ id, start, allDay, classNames }) => ({ id, start, allDay, classNames })), [
        { id: 'task', start: '2026-12-11', allDay: true, classNames: ['cal-task'] },
        { id: 'scheduled', start: '2026-12-14T10:30', allDay: false, classNames: ['cal-scheduled'] },
        { id: 'done', start: '2026-12-10', allDay: true, classNames: ['cal-done'] },
        { id: 'timed-task', start: '2026-12-10T14:00', allDay: false, classNames: ['cal-task'] },
        { id: 'untimed', start: '2026-12-16', allDay: true, classNames: ['cal-scheduled'] },
    ]);
});

test('calendarEvents honours dateOverride: a replaced date moves the event, a removed one puts it on its page day', () => {
    const pages = [page('2026-12-09')];
    const blocks = [
        withData(block('moved', '2026-12-09', 'o fri 14:30 dentist'), { dateOverride: '2026-12-15' }),
        withData(block('cleared', '2026-12-09', 'o fri dentist', 'c'), { dateOverride: false }),
    ];
    assert.deepEqual(shownEvents(calendarEvents(blocks, pages, REF)), [
        { id: 'moved', title: 'dentist', start: '2026-12-15T14:30', allDay: false },
        { id: 'cleared', title: 'fri dentist', start: '2026-12-09', allDay: true },
    ]);
});

test('calendarEvents leaves out an event dated to a month or a year, which has no day to show it on', () => {
    const pages = [page('2026-12-09')];
    const blocks = [block('month', '2026-12-09', 'o 2027 Mar conference'), block('year', '2026-12-09', 'o 2027 retreat', 'c')];
    assert.deepEqual(calendarEvents(blocks, pages, REF), []);
});

test('calendarEvents names the day a click opens, and takes the title from the first line only', () => {
    const [event] = calendarEvents([block('a', '2026-12-09', '* o fri 14:30 dentist\nbring forms')], [page('2026-12-09')], REF);
    assert.equal(event.title, 'dentist');
    assert.equal(event.href, '#/journal/2026-12-11');
});

const task = (id, text, dateOverride) => {
    const record = block(id, '2026-06-15', text);
    if (dateOverride !== undefined) record.data.dateOverride = dateOverride;
    return { block: record, page: page('2026-06-15') };
};
const TODAY = new Date(2026, 11, 9, 10, 0);
const groupIds = tasks => Object.fromEntries(groupTasks(tasks, TODAY).map(({ name, tasks: members }) => [name, ids(members)]));

test('groupTasks puts day-precision tasks under overdue, today or upcoming by their date', () => {
    const tasks = [task('past', '. 2026-12-08 a'), task('now', '. 2026-12-09 b'), task('later', '. 2026-12-10 c'), task('far', '. 2027 Mar 14 renew passport')];
    assert.deepEqual(groupIds(tasks), { overdue: ['past'], today: ['now'], upcoming: ['later', 'far'], undated: [] });
});

test('groupTasks lists the four groups in order, and tasks without a date under undated', () => {
    const groups = groupTasks([task('plain', '. buy milk')], TODAY);
    assert.deepEqual(groups.map(group => group.name), ['overdue', 'today', 'upcoming', 'undated']);
    assert.deepEqual(ids(groups[3].tasks), ['plain']);
});

test('groupTasks counts a month or year as overdue only once it has fully passed', () => {
    const tasks = [
        task('last-month', '. 2026 Nov a'), task('this-month', '. 2026 Dec b'), task('next-month', '. 2027 Jan c'),
        task('last-year', '. 2025 d'), task('this-year', '. 2026 e'), task('next-year', '. 2028 f'),
    ];
    assert.deepEqual(groupIds(tasks), { overdue: ['last-year', 'last-month'], today: [], upcoming: ['this-year', 'this-month', 'next-month', 'next-year'], undated: [] });
});

test('groupTasks orders overdue and upcoming tasks by date, and keeps the given order otherwise', () => {
    const tasks = [task('b', '. 2027 Mar 14 b'), task('u1', '. one'), task('a', '. 2026-12-20 a'), task('u2', '. two'), task('old', '. 2026-01-01 old')];
    assert.deepEqual(groupIds(tasks), { overdue: ['old'], today: [], upcoming: ['a', 'b'], undated: ['u1', 'u2'] });
});

test('groupTasks uses the date override over the text, and none when the date was removed', () => {
    const tasks = [task('moved', '. 2027 Mar 14 a', '2026-12-01'), task('removed', '. 2027 Mar 14 b', false)];
    assert.deepEqual(groupIds(tasks), { overdue: ['moved'], today: [], upcoming: [], undated: ['removed'] });
});

const early = (record, createdAt) => ({ ...record, data: { ...record.data, createdAt } });
const WRITTEN = new Date(2026, 11, 1, 9, 0).toISOString();

test('groupTasks resolves a relative date against the createdAt of the task, so it becomes overdue', () => {
    const tasks = [{ block: early(block('fri', '2026-06-15', '. fri pay rent'), WRITTEN), page: page('2026-06-15') }];
    assert.deepEqual(groupIds(tasks), { overdue: ['fri'], today: [], upcoming: [], undated: [] });
});

test('groupTasks puts a task with only a time, which has no date, under undated', () => {
    const tasks = [task('timed', 'o 14:30 call')];
    assert.deepEqual(groupIds(tasks), { overdue: [], today: [], upcoming: [], undated: ['timed'] });
});

test('scheduledOn and calendarEvents resolve a relative date against the createdAt of the block', () => {
    const blocks = [early(block('a', '2026-12-01', 'o fri dentist'), WRITTEN)];
    const pages = [page('2026-12-01'), page('2026-12-04')];
    assert.deepEqual(scheduledOn(blocks, pages, '2026-12-04', REF).map(item => item.block.id), ['a']);
    assert.deepEqual(scheduledOn(blocks, pages, '2026-12-11', REF), []);
    assert.equal(calendarEvents(blocks, pages, REF)[0].href, '#/journal/2026-12-04');
});

test('scheduledOn lists year dates on future/YYYY and month dates on the month page', () => {
    const blocks = [
        block('year', '2026-12-09', '< 2027 someday', 'b'),
        block('month', '2026-12-09', '< 2027 Mar call bank', 'c'),
        block('day', '2026-12-09', '. 2027-03-14 renew', 'd'),
    ];
    const pages = [page('2026-12-09')];
    assert.deepEqual(scheduled(blocks, pages, 'future/2027'), ['year']);
    assert.deepEqual(scheduled(blocks, pages, '2027-03'), ['month']);
});

test('futureLog groups a year into 12 months and no month', () => {
    const today = new Date(2026, 11, 9);
    const blocks = [
        block('month', '2026-12-09', '< 2027 Mar call bank', 'b'),
        block('day', '2026-12-09', '. 2027-03-02 renew', 'c'),
        block('year', '2026-12-09', '. 2027 learn piano', 'd'),
        block('now', '2026-12-09', '. 2026-12-20 this month', 'e'),
        block('sched', '2026-12-09', '< 2026-12 this month scheduled', 'f'),
        block('plain', 'future/2027', 'typed in the log', 'b'),
        block('ownyear', 'future/2027', '. 2027 own year', 'c'),
        block('ownmonth', 'future/2027', '. 2027 May own month', 'd'),
        block('other', '2026-12-09', '< 2028 Jan other year', 'g'),
    ];
    const pages = [page('2026-12-09'), page('future/2027', 'future')];
    const log = futureLog(blocks, pages, 2027, today);
    assert.equal(log.months.length, 12);
    assert.equal(log.months[2].month, '2027-03');
    assert.deepEqual(log.months[2].items.map(item => item.block.id), ['month', 'day']);
    assert.deepEqual(log.months[4].items.map(item => item.block.id), ['ownmonth']);
    assert.deepEqual(log.noMonth.map(item => item.block.id), ['year']);
    const current = futureLog(blocks, pages, 2026, today);
    assert.deepEqual(current.months[11].items.map(item => item.block.id), ['sched']);
});

test('calendarEvents expands a monthly event to each of its days in the range, and leaves it out without a range', () => {
    const pages = [page('2026-12-09')];
    const blocks = [block('rent', '2026-12-09', 'o every month 14 rent')];
    assert.deepEqual(shownEvents(calendarEvents(blocks, pages, REF, { from: '2026-11-29', to: '2027-02-28' })), [
        { id: 'rent:2026-12-14', title: 'rent', start: '2026-12-14', allDay: true },
        { id: 'rent:2027-01-14', title: 'rent', start: '2027-01-14', allDay: true },
        { id: 'rent:2027-02-14', title: 'rent', start: '2027-02-14', allDay: true },
    ]);
    assert.deepEqual(calendarEvents(blocks, pages, REF), []);
});

test('calendarEvents shows a routine at its time each day from the day it was written, opening its page', () => {
    const pages = [page('2026-12-09'), page('habits', 'named')];
    const blocks = [block('walk', '2026-12-09', 'o every day 07:00 walk'), block('read', 'habits', 'o every 2d 21:00 read')];
    const events = calendarEvents(blocks, pages, REF, { from: '2026-12-07', to: '2026-12-11' });
    assert.deepEqual(shownEvents(events), [
        { id: 'walk:2026-12-09', title: 'walk', start: '2026-12-09T07:00', allDay: false },
        { id: 'walk:2026-12-10', title: 'walk', start: '2026-12-10T07:00', allDay: false },
        { id: 'walk:2026-12-11', title: 'walk', start: '2026-12-11T07:00', allDay: false },
        { id: 'read:2026-12-09', title: 'read', start: '2026-12-09T21:00', allDay: false },
        { id: 'read:2026-12-11', title: 'read', start: '2026-12-11T21:00', allDay: false },
    ]);
    assert.equal(events[0].href, '#/journal/2026-12-09');
    assert.equal(events[3].href, '#/page/habits');
});

test('calendarEvents marks a single event editable with its block id, and a recurring one not editable', () => {
    const pages = [page('2026-12-09')];
    const blocks = [block('once', '2026-12-09', 'o fri 14:30 dentist'), block('weekly', '2026-12-09', 'o every day 09:00 standup', 'c')];
    const events = calendarEvents(blocks, pages, REF, { from: '2026-12-07', to: '2026-12-13' });
    const once = events.find(event => event.id === 'once');
    assert.equal(once.blockId, 'once');
    assert.notEqual(once.editable, false);
    const weekly = events.find(event => event.id.startsWith('weekly:'));
    assert.equal(weekly.blockId, 'weekly');
    assert.equal(weekly.editable, false);
});

test('eventText makes an event block for a day, with a time when it has one', () => {
    assert.equal(eventText('standup', '2026-12-16', '10:00'), 'o 2026-12-16 10:00 standup');
    assert.equal(eventText('  party ', '2026-12-24', null), 'o 2026-12-24 party');
});

test('rescheduleText replaces the date phrase and time of an event with the new day and time', () => {
    assert.equal(rescheduleText('o fri 14:30 dentist', CREATED, '2026-12-10', '09:00'), 'o 2026-12-10 09:00 dentist');
    assert.equal(rescheduleText('o 2026 Dec 24 party', CREATED, '2026-12-26', null), 'o 2026-12-26 party');
    assert.equal(rescheduleText('o fri 14:30 dentist', CREATED, '2026-12-12', null), 'o 2026-12-12 dentist');
});

test('rescheduleText replaces a time-only phrase, and adds a phrase to an event dated by its journal page', () => {
    assert.equal(rescheduleText('o 09:15 school run', CREATED, '2026-12-11', '08:30'), 'o 2026-12-11 08:30 school run');
    assert.equal(rescheduleText('o standup', CREATED, '2026-12-11', '10:00'), 'o 2026-12-11 10:00 standup');
});

test('calendarEvents gives a ranged event its end: a time on its day, or the day after its last day when all day', () => {
    const pages = [page('2026-12-09')];
    const blocks = [
        block('dentist', '2026-12-09', 'o fri 14:30-15:30 dentist'),
        block('conf', '2026-12-09', 'o 2027 Mar 14 - 2027 Mar 16 conference', 'c'),
        block('trip', '2026-12-09', 'o 2027-03-14 09:00 - 2027-03-16 17:00 trip', 'd'),
    ];
    assert.deepEqual(calendarEvents(blocks, pages, REF).map(({ id, start, end, allDay }) => ({ id, start, end, allDay })), [
        { id: 'dentist', start: '2026-12-11T14:30', end: '2026-12-11T15:30', allDay: false },
        { id: 'conf', start: '2027-03-14', end: '2027-03-17', allDay: true },
        { id: 'trip', start: '2027-03-14T09:00', end: '2027-03-16T17:00', allDay: false },
    ]);
});

test('rescheduleText moves a range and keeps its length', () => {
    assert.equal(rescheduleText('o fri 14:30-15:30 dentist', CREATED, '2026-12-10', '09:00'), 'o 2026-12-10 09:00-10:00 dentist');
    assert.equal(rescheduleText('o 2027 Mar 14 - 2027 Mar 16 conf', CREATED, '2027-03-20', null), 'o 2027-03-20 - 2027-03-22 conf');
    assert.equal(rescheduleText('o fri 23:00-23:45 x', CREATED, '2026-12-10', '23:30'), 'o 2026-12-10 23:30 - 2026-12-11 00:15 x');
    assert.equal(rescheduleText('o fri 14:30-15:30 dentist', CREATED, '2026-12-12', null), 'o 2026-12-12 dentist');
});

test('rescheduleText keeps the days of a timed start with no end time, and the length shown with an override', () => {
    assert.equal(rescheduleText('o 2026-12-10 09:00 - 2026-12-12 conf', CREATED, '2026-12-15', '10:00'), 'o 2026-12-15 10:00 - 2026-12-17 conf');
    assert.equal(rescheduleText('o 2027 Mar 14 - 2027 Mar 16 conf', CREATED, '2027-03-20', null, '2027-03-15'), 'o 2027-03-20 - 2027-03-21 conf');
});

test('taskChildren counts every descendant and shows them in outline order with their depth', () => {
    const blocks = [
        block('t', '2026-06-15', '. pack', 'b'),
        block('n', '2026-06-15', '- check weather', 'b', 't'),
        block('e', '2026-06-15', 'o 18:00 taxi', 'c', 't'),
        block('d', '2026-06-15', 'x deep', 'b', 'n'),
        block('gone', '2026-06-15', '', 'd', 't', true),
    ];
    const { count, shown } = taskChildren(buildTree(blocks), 't', {});
    assert.equal(count, 3);
    assert.deepEqual(shown.map(({ block: child, depth }) => [child.id, depth]), [['n', 0], ['d', 1], ['e', 0]]);
});

test('taskChildren keeps children folded on their source page folded, but still counts them', () => {
    const blocks = [block('t', '2026-06-15', '. pack', 'b'), block('n', '2026-06-15', '- note', 'b', 't'), block('d', '2026-06-15', '- deep', 'b', 'n'), block('e', '2026-06-15', '- next', 'c', 't')];
    const { count, shown } = taskChildren(buildTree(blocks), 't', { n: true });
    assert.equal(count, 3);
    assert.deepEqual(shown.map(({ block: child }) => child.id), ['n', 'e']);
});

test('taskChildren is empty for a task with no children', () => {
    assert.deepEqual(taskChildren(buildTree([block('t', '2026-06-15', '. pack', 'b')]), 't', {}), { count: 0, shown: [] });
});

test('openTasks lists a nested open sub-task on its own, and marker filtering looks only at the top-level task', () => {
    const blocks = [block('parent', '2026-06-15', '. pack', 'b'), block('child', '2026-06-15', '. passport @home', 'b', 'parent')];
    const open = openTasks(blocks, [page('2026-06-15')]);
    assert.deepEqual(ids(open), ['parent', 'child']);
    assert.deepEqual(ids(filterTasks(open, '@home')), ['child']);
});

test('linkedReferences terminates on a parent cycle and lists the block the cycle is broken at once', () => {
    const pages = [page('2026-06-15'), page('idea', 'named')];
    const blocks = [block('a', '2026-06-15', 'x [[idea]]', 'b', 'b'), block('b', '2026-06-15', 'y [[idea]]', 'c', 'a')];
    const [group] = linkedReferences(blocks, pages, 'page:idea');
    assert.deepEqual(group.blocks.map(item => item.id), ['a']);
});
