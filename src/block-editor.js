import { editRecord, deleteRecord, pageId } from './records.js';
import { parse, withDate, linkedTitles, toggleTask, openSubtasks, changesSignifier, completes, glyphOf } from './signifiers.js';
import { renderBlock } from './markdown.js';
import { effectiveDate, isDateValue, rangeText, displayDate, futureMonths } from './dates.js';
import { keyAction, focusAfterDelete, autosize, focusEditor, restoreCaret, detectTrigger, suggest, accept, bracketEdit, completionKey, moveSelection, caretPlacement } from './editor.js';
import { descendantIds, moveToPage } from './outline.js';
import { searchIndex } from './search.js';
import { recurPlan } from './migrate.js';
import { blocksOfPage } from './store.js';
import * as session from './session.js';

// What every screen that edits blocks shares: saving, undo, focus, the `/` popup and the keys that edit one block.
// The Journal and the Tasks screen spread this into their Alpine data and supply what differs. A block is identified by
// its id, which is also the `key` of its entry on screen: { key, text }.
//
// A screen must define:
//   entries()          the reactive list of entries on screen, in order
//   recordOf(key)      the newest record of a block, if it has one
//   outlineOf(key)     records of the page the block is on, each with its text in `data`
//   stored(records)    records were just committed: keep them as the newest versions
//   leave(key)         focus moved away from a block
//   refresh()          show the entries again after records changed
//   removed(next, notFirst)  blocks were deleted; `next` is the key to focus, if any
// and may define:
//   draft(key, force)  a first record for an entry that has none, or null
//   discard(key)       forget a block that was deleted
//   onStructureKey(entry, action, event)  keys that change the outline

// A changed signifier is stamped with `stateAt`, however it was changed.
const stateFields = (before, after, now) => (changesSignifier(before, after) ? { stateAt: now.toISOString() } : {});

export function blockEditor() {
    let clock;
    let writer;
    let handle;
    let wantedCaret = 'end';
    let completeOnReady = null;
    // Where the trigger was when Escape closed the popup: it stays closed until that trigger is gone.
    let dismissed = null;
    const unsynced = new Set();

    return {
        focusedKey: null,
        habits: null,
        saveError: false,
        completion: null,
        dateEditKey: null,
        dateEditMode: null,
        dateEditRefocus: false,

        async adopt(records) {
            clock = await session.getClock(records);
        },

        tick() {
            return clock.tick();
        },

        // Starts showing records that other screens write, once the screen can display them.
        attach() {
            session.register(this.focusHandle());
        },

        focusHandle() {
            handle ??= {
                release: () => this.release(),
                show: (records, options) => this.show(records, options),
                focusOn: key => this.focusOn(key),
            };
            return handle;
        },

        syncOthers(records) {
            session.sync(records, this.focusHandle());
        },

        // Writes in flight are not awaited by the editor, so a failure is shown instead of thrown.
        persist(record, options) {
            writer ??= session.writer(failing => { this.saveError = failing; });
            writer(record, options);
        },

        render(entry) {
            return renderBlock(entry.text, entry.createdAt, entry.dateOverride, this.habits);
        },

        // The date chip opens a small editor: a corrected date or none, kept as the block's `dateOverride` (SPEC §7.2).
        // `mode` is 'day' (`/date`, `/schedule`) or 'month' (`/future`); a chip picks the one that fits its date. With `refocus`,
        // opened while typing, the block takes the caret back when the editor closes.
        editDate(key, mode = null, { refocus = false } = {}) {
            this.dateEditKey = key;
            this.dateEditMode = mode;
            this.dateEditRefocus = refocus;
        },

        // A click outside closes it, except the click on the chip that opened it, which is still on its way up the page.
        // Escape (no event) gives the caret back; a click elsewhere keeps the focus where it went.
        closeDateEditor(event) {
            const opener = event?.target.closest('.date-chip')?.closest('[data-key]');
            if (opener?.dataset.key === this.dateEditKey) return;
            const key = this.dateEditKey;
            this.dateEditKey = null;
            if (event) this.dateEditRefocus = false;
            else this.returnFromDateEditor(key);
        },

        // Typing goes on in the block, with the caret after its date phrase.
        returnFromDateEditor(key) {
            if (!this.dateEditRefocus) return;
            this.dateEditRefocus = false;
            const entry = this.entry(key);
            if (!entry) return;
            const found = effectiveDate({ data: { text: entry.text, createdAt: entry.createdAt } });
            const at = found ? found.end : 'end';
            // A textarea still on screen takes the caret now; one that is not is focused by editorReady when it is inserted.
            const textarea = this.$root?.querySelector(`[data-key="${key}"] textarea`);
            if (textarea) focusEditor(textarea, at);
            this.setFocus(key, at);
        },

        // A day picker, or a list of the coming months for a date of a month or a year, which a day picker cannot show.
        dateEditKind(entry) {
            if (this.dateEditMode) return this.dateEditMode;
            const precision = this.editedDate(entry)?.precision;
            return precision === 'month' || precision === 'year' ? 'month' : 'day';
        },

        dateEditValue(entry) {
            return this.editedDate(entry)?.date ?? '';
        },

        dateEditDay(entry) {
            const found = this.editedDate(entry);
            return found?.precision === 'day' ? found.date : '';
        },

        // A scheduled task can have a time on its day.
        dateEditTime(entry) {
            return this.dateEditKind(entry) === 'day' && parse(entry.text).signifier === '<';
        },

        // The coming months, after the block's own month or year when it is not one of them.
        monthOptions(entry) {
            const options = futureMonths(new Date());
            const value = this.dateEditValue(entry);
            if (!value || value.length === 10 || options.some(option => option.value === value)) return options;
            return [{ value, label: displayDate(value) }, ...options];
        },

        editedDate(entry) {
            return effectiveDate({ data: { text: entry.text, dateOverride: entry.dateOverride, createdAt: entry.createdAt } });
        },

        // A block with no date phrase gets the date written into its text after the signifier: an override needs a phrase to correct.
        setDate(entry, date) {
            if (!isDateValue(date)) return;
            const { key } = entry;
            const mode = this.dateEditMode;
            const refocus = this.dateEditRefocus;
            // A scheduled task's time is picked after its day, so the editor stays open for it.
            const stay = date.length === 10 && this.dateEditTime(entry);
            // A phrase whose date was removed is still there to correct.
            if (effectiveDate({ data: { text: entry.text, createdAt: entry.createdAt } })) this.overrideDate(entry, date);
            else this.writeText(entry, withDate(entry.text, date));
            if (stay) this.editDate(key, mode, { refocus });
            else this.returnFromDateEditor(key);
        },

        // An event on a day, or at a time on its journal day, can have a range: its start and end are edited from the chip.
        rangeEditable(entry) {
            const found = this.editedDate(entry);
            return parse(entry.text).signifier === 'o' && (found?.precision === 'day' || Boolean(found?.time));
        },

        // A range that would not end after it starts is refused with a message and the block is left as it was.
        setRange(entry, patch) {
            const found = this.editedDate(entry);
            const time = 'time' in patch ? patch.time : found?.time;
            const endTime = 'endTime' in patch ? patch.endTime : found?.endTime;
            if (endTime && !time) {
                window.dispatchEvent(new CustomEvent('toast', { detail: { message: 'Set a start time first.' } }));
                this.dateEditKey = null;
                return;
            }
            const text = rangeText(entry.text, entry.createdAt, entry.dateOverride, patch);
            if (text === null) {
                window.dispatchEvent(new CustomEvent('toast', { detail: { message: 'The end must be after the start.' } }));
                this.dateEditKey = null;
                return;
            }
            if (text !== entry.text) this.writeText(entry, text);
            this.dateEditKey = null;
            this.returnFromDateEditor(entry.key);
        },

        writeText(entry, text) {
            this.dateEditKey = null;
            const before = this.recordOf(entry.key);
            if (!before || before.deleted) return;
            entry.text = text;
            const textarea = this.$root?.querySelector(`[data-key="${entry.key}"] textarea`);
            if (textarea) textarea.value = text;
            this.commit([[before, editRecord(before, { text }, clock.tick())]]);
            this.refresh();
        },

        removeDate(entry) {
            this.overrideDate(entry, false);
            this.returnFromDateEditor(entry.key);
        },

        overrideDate(entry, dateOverride) {
            this.dateEditKey = null;
            const before = this.recordOf(entry.key);
            if (!before || before.deleted) return;
            this.commit([[before, editRecord(before, { dateOverride }, clock.tick())]]);
            this.refresh();
        },

        signifier(text) {
            return parse(text).signifier;
        },

        glyph: glyphOf,

        entry(key) {
            return this.entries().find(entry => entry.key === key);
        },

        setFocus(key, caret = 'end', { tidy = true } = {}) {
            const moved = session.takeFocus(this.focusHandle(), this.focusedKey === key);
            const previous = this.focusedKey;
            if (moved) this.completion = null;
            wantedCaret = caret;
            this.focusedKey = key;
            this.reveal?.(key);
            if (tidy && previous !== null && previous !== key) this.leave(previous);
        },

        release() {
            const key = this.focusedKey;
            this.focusedKey = null;
            if (key !== null) this.leave(key);
        },

        focusOn(key) {
            this.setFocus(key);
            queueMicrotask(() => {
                const textarea = this.$root?.querySelector(`[data-key="${key}"] textarea`);
                if (!textarea) return;
                autosize(textarea);
                // Moving a block in the DOM drops its focus.
                restoreCaret(textarea, textarea.value.length, textarea.value.length);
            });
        },

        // Runs when an entry's textarea is inserted, in the same render pass, so keystrokes right after Enter are not lost.
        editorReady(textarea) {
            focusEditor(textarea, wantedCaret);
            if (completeOnReady !== null && textarea.closest('[data-key]')?.dataset.key === completeOnReady) {
                completeOnReady = null;
                this.syncCompletion(textarea);
            }
        },

        // Saved and undoable like any edit, with the completion open as if the text had been typed.
        prefill(key, text) {
            this.entry(key).text = text;
            this.flush(key, { force: true });
            this.setFocus(key);
            const textarea = this.$root?.querySelector(`[data-key="${key}"] textarea`);
            if (textarea) {
                textarea.value = text;
                focusEditor(textarea, 'end');
                autosize(textarea);
                this.syncCompletion(textarea);
            } else {
                completeOnReady = key;
            }
        },

        // Every edit to a block record goes through here: it is saved and put on the undo stack as one step.
        commit(changes, group = null, options = {}) {
            if (changes.length === 0) return;
            this.$dispatch('toast-dismiss');
            session.commit((record, writeOptions) => this.persist(record, writeOptions), changes, group, options);
            this.stored(changes.map(([, after]) => after));
            for (const [, after] of changes) {
                const entry = this.entry(after.id);
                if (entry) Object.assign(entry, { dateOverride: after.data.dateOverride, timer: after.data.timer });
            }
        },

        undo() {
            this.travel('undo');
        },

        redo() {
            this.travel('redo');
        },

        travel(direction) {
            this.$dispatch('toast-dismiss');
            session.travel(direction, clock, record => this.persist(record));
        },

        // `typing` is a save in the middle of a word: a half-typed link must not create a page, so pages wait for the next flush.
        flush(key, { force = false, typing = false } = {}) {
            const entry = this.entry(key);
            const before = this.recordOf(key);
            if (!entry || before?.deleted) return;
            const after = before
                ? (before.data.text === entry.text ? null : editRecord(before, { text: entry.text, ...stateFields(before.data.text, entry.text, new Date()) }, clock.tick()))
                : this.draft?.(key, force) ?? null;
            if (after) this.commit([[before, after]], `text:${key}`, { silent: typing });
            if (typing) {
                unsynced.add(key);
            } else if (after || unsynced.has(key)) {
                unsynced.delete(key);
                if (!after) session.flushSync([key]);
            }
            if (!typing) this.linkPages(entry.text);
        },

        // Writing a block that links a page creates the page if it does not exist.
        linkPages(text) {
            for (const title of linkedTitles(text)) session.ensurePage(title, clock, record => this.persist(record));
        },

        // Saved on every input rather than debounced: IndexedDB writes started during unload are lost, so a
        // debounce would drop the last keystrokes of a reload straight after typing. Blur and pagehide flush as well.
        onInput(entry, event) {
            const edit = bracketEdit(event.target.value, event.target.selectionStart, event.data);
            if (edit) {
                event.target.value = edit.text;
                event.target.setSelectionRange(edit.caret, edit.caret);
            }
            entry.text = event.target.value;
            autosize(event.target);
            this.flush(entry.key, { typing: true });
            this.syncCompletion(event.target);
        },

        // Replaces the text of the focused block as one undo step of its own, saved at once, with the caret where it was.
        rewrite(entry, textarea, text) {
            const { selectionStart, selectionEnd } = textarea;
            // `typing`: the text being replaced may hold half a link, which must not create a page.
            this.flush(entry.key, { force: true, typing: true });
            const before = this.recordOf(entry.key);
            entry.text = text;
            textarea.value = text;
            textarea.setSelectionRange(selectionStart, selectionEnd);
            autosize(textarea);
            const now = new Date();
            const after = editRecord(before, { text, ...stateFields(before.data.text, text, now) }, clock.tick());
            // Completing a recurring task adds its next occurrence in the same undo step (SPEC §8.4).
            const next = completes(before.data.text, text) ? recurPlan(this.outlineOf(entry.key).map(block => ({ ...block, data: { ...this.recordOf(block.id)?.data, ...block.data } })), after, { tick: () => clock.tick(), now }) : [];
            this.commit([[before, after], ...next]);
            if (next.length) {
                const made = next.map(([, record]) => record);
                this.show(made);
                this.syncOthers(made);
            }
            if (completes(before.data.text, text)) this.offerSubtasks(entry.key);
            this.linkPages(text);
        },

        // A block was just completed: when tasks below it are still open, a toast offers to complete them too.
        offerSubtasks(key) {
            const ids = openSubtasks(this.outlineOf(key), key);
            if (ids.length === 0) return;
            this.$dispatch('toast', {
                message: `${ids.length} open sub-task${ids.length === 1 ? '' : 's'}`,
                actions: [
                    { label: 'Complete them too', run: () => this.completeAll(ids, key) },
                    { label: 'Undo', run: () => this.undo() },
                ],
            });
        },

        // Every task in `ids` becomes done as one undo step; focus goes back to the parent so Cmd-Z works at once.
        completeAll(ids, parentKey) {
            const stateAt = new Date().toISOString();
            const changes = [];
            for (const id of ids) {
                const before = this.recordOf(id);
                const text = before && toggleTask(before.data.text);
                if (text === null || text === undefined) continue;
                const entry = this.entry(id);
                if (entry) entry.text = text;
                changes.push([before, editRecord(before, { text, stateAt }, clock.tick())]);
            }
            this.commit(changes);
            this.focusOn(parentKey);
            this.refresh();
        },

        // The block and everything under it go in one undo step.
        remove(entry) {
            const { key } = entry;
            const keys = this.entries().map(other => other.key);
            const doomed = [key, ...descendantIds(this.outlineOf(key), key)];
            const next = focusAfterDelete(keys.filter(other => other === key || !doomed.includes(other)), key);
            if (next === null && !this.recordOf(key)) return;
            const removed = doomed.flatMap(id => {
                const record = this.recordOf(id);
                return record ? [[record, deleteRecord(record, clock.tick())]] : [];
            });
            this.commit(removed);
            doomed.forEach(id => this.discard?.(id));
            this.removed(next, keys.indexOf(key) > 0);
        },

        onKeydown(entry, event) {
            // `/pomo …` or `/med …` and Enter turns the block into a timer block (SPEC §8.9), even with `/med` still in the popup.
            if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && this.startTimer?.(entry)) {
                event.preventDefault();
                this.completion = null;
                return;
            }
            const completing = this.completion ? completionKey(event) : null;
            if (completing) {
                event.preventDefault();
                this.onCompletionKey(entry, completing, event.target);
                return;
            }
            const action = keyAction(event, event.target.value);
            if (action === null) return;
            event.preventDefault();
            if (action === 'toggleTask') this.rewrite(entry, event.target, toggleTask(event.target.value));
            else if (action === 'deleteBlock') this.remove(entry);
            else if (action === 'undo' || action === 'redo') this[action]();
            else this.onStructureKey?.(entry, action, event);
        },

        // Opens, updates or closes the popup from the text before the caret. Runs on input and whenever the caret may have moved.
        syncCompletion(textarea) {
            const caret = textarea.selectionStart;
            const trigger = textarea.selectionEnd === caret ? detectTrigger(textarea.value.slice(0, caret)) : null;
            if (!trigger) dismissed = null;
            const items = trigger && trigger.start !== dismissed ? suggest(trigger.mode, trigger.query, { pages: query => searchIndex.pages(query), habits: () => [...(this.habits?.values() ?? [])].map(habit => habit.name) }) : [];
            if (items.length === 0) {
                this.completion = null;
                return;
            }
            const same = this.completion?.start === trigger.start && this.completion.query === trigger.query;
            this.completion = { ...trigger, items, index: same ? this.completion.index : 0, style: caretPlacement(textarea, caret, items.length) };
        },

        closeCompletion({ dismiss = false } = {}) {
            if (dismiss) dismissed = this.completion.start;
            this.completion = null;
        },

        onCompletionKey(entry, key, textarea) {
            if (key === 'accept') return this.acceptCompletion(entry, textarea);
            if (key === 'close') return this.closeCompletion({ dismiss: true });
            this.completion.index = moveSelection(this.completion.index, this.completion.items.length, key === 'next' ? 1 : -1);
            this.$nextTick(() => this.$root.querySelector('[data-completion] [aria-selected=true]')?.scrollIntoView({ block: 'nearest' }));
        },

        acceptCompletion(entry, textarea, index = this.completion.index) {
            const { items, ...trigger } = this.completion;
            const result = accept(textarea.value, trigger, textarea.selectionStart, items[index]);
            this.completion = null;
            if (result.continues) return this.continueTyping(entry, textarea, result);
            if (result.move !== undefined) return this.moveBlock(entry, textarea, result);
            this.rewrite(entry, textarea, result.text);
            textarea.setSelectionRange(result.caret, result.caret);
            // Scheduling needs a date, so its chip opens straight away (SPEC §8.5).
            if (items[index].signifier === '<' || result.editDate) this.editDate(entry.key, result.editDate ?? 'day', { refocus: true });
        },

        // An accepted action that wants more typed after it (`/move `): the text changes as if it were typed, and the popup follows.
        continueTyping(entry, textarea, { text, caret }) {
            entry.text = text;
            textarea.value = text;
            textarea.setSelectionRange(caret, caret);
            autosize(textarea);
            this.flush(entry.key, { typing: true });
            this.syncCompletion(textarea);
        },

        // `/move <page>`: the block, with the `/move` text removed, and everything under it go to the end of the page as one undo
        // step, which also takes back the typing of `/move`: undoing it restores the text as it was before.
        async moveBlock(entry, textarea, { text, move: title }) {
            const { key } = entry;
            this.flush(key, { force: true, typing: true });
            const before = this.recordOf(key);
            const target = pageId(title);
            const plan = moveToPage(this.outlineOf(key), key, await blocksOfPage(target), target);
            if (!before || !plan) return;
            entry.text = text;
            textarea.value = text;
            // A child that was never saved (still empty) has no record to move.
            const changes = plan.filter(({ id }) => this.recordOf(id)).map(({ id, ...place }) => {
                const record = this.recordOf(id);
                const after = editRecord(record, id === key ? { ...place, text } : place, this.tick());
                return [id === key ? { ...record, data: { ...record.data, text } } : record, after];
            });
            session.ensurePage(title, clock, record => this.persist(record));
            this.commit(changes, `text:${key}`, { fold: true });
            const moved = changes.map(([, after]) => after);
            this.syncOthers(moved);
            const { fallback } = this.show(moved);
            if (fallback) this.focusOn(fallback);
        },

        pickCompletion(entry, index, event) {
            this.acceptCompletion(entry, event.target.closest('[data-key]').querySelector('textarea'), index);
        },
    };
}
