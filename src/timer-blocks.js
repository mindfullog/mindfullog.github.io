import { editRecord, deleteRecord } from './records.js';
import { allRecords, getMeta } from './store.js';
import { notify } from './notify.js';
import { phaseEndNotice } from './notifications.js';
import { parseCommand, startTimer as newTimer, remaining, finished, pause, resume, nextPhase, formatRemaining, intentionOf, TIMER_DEFAULTS } from './timers.js';

const MINUTE = 60_000;
const PHASE_LABELS = { break: 'Break', long: 'Long break' };

// A phase end is handled once per tab, even when the block is on more than one screen.
const handled = new Set();
const notified = new Set();
const STALE = 2 * MINUTE;

export async function loadTimerSettings() {
    try {
        return { ...TIMER_DEFAULTS, ...(await getMeta('timers')) };
    } catch {
        return { ...TIMER_DEFAULTS };
    }
}

// Timer blocks (SPEC §8.9), for a screen built on blockEditor() that also defines `siblingRecords(key, texts, where)`.
export function timerBlocks() {
    let interval;
    let wakeLock = null;
    let onVisible;
    let settings = { ...TIMER_DEFAULTS };
    let onSettings;

    return {
        now: Date.now(),
        overlayKey: null,

        startClock() {
            loadTimerSettings().then(loaded => { settings = loaded; });
            onSettings = ({ detail }) => { settings = detail; };
            window.addEventListener('timer-settings', onSettings);
            onVisible = () => {
                if (!document.hidden && this.overlayKey !== null) this.lockScreen();
            };
            document.addEventListener('visibilitychange', onVisible);
            interval = setInterval(() => this.tickTimers(), 1000);
            this.tickTimers();
        },

        stopClock() {
            clearInterval(interval);
            window.removeEventListener('timer-settings', onSettings);
            document.removeEventListener('visibilitychange', onVisible);
            this.unlockScreen();
        },

        tickTimers() {
            const running = this.blocks.filter(block => block.timer);
            if (running.length === 0) {
                if (this.overlayKey !== null) this.closeOverlay();
                return;
            }
            this.now = Date.now();
            for (const block of running) {
                const { timer } = block;
                if (!finished(timer, this.now)) continue;
                this.notifyPhaseEnd(block);
                if (timer.phase === 'focus') continue;
                const once = `${block.key}:${timer.startedAt}:${timer.phase}`;
                if (handled.has(once)) continue;
                handled.add(once);
                if (timer.kind === 'meditation') this.completeMeditation(block);
                else this.setTimer(block, nextPhase(timer, this.now, settings));
            }
            if (this.overlayKey !== null && !running.some(block => block.key === this.overlayKey)) this.closeOverlay();
        },

        // One notification per phase end; a phase that ended long ago, such as on opening the app, stays quiet.
        notifyPhaseEnd(block) {
            const { timer } = block;
            const once = `${block.key}:${timer.startedAt}:${timer.phase}`;
            if (notified.has(once)) return;
            notified.add(once);
            if (this.now - (timer.startedAt + timer.pausedMs + timer.durationMs) > STALE) return;
            notify(phaseEndNotice(timer, block.key));
        },

        // Returns true when the block's text is a timer command; the timer starts once settings and other timers are checked.
        startTimer(entry) {
            const command = parseCommand(entry.text);
            if (!command) return false;
            // Focus moves on at once, so typing straight after Enter does not land in the block that becomes the timer.
            this.flush(entry.key, { force: true });
            if (this.focusedKey === entry.key) this.insertBelow(entry);
            this.prepareTimer(entry, command);
            return true;
        },

        async prepareTimer(entry, command) {
            settings = await loadTimerSettings();
            // Records on this screen are newer than the store while their writes are in flight.
            const byId = new Map((await allRecords('block')).map(record => [record.id, record]));
            for (const block of this.blocks) {
                const record = this.recordOf(block.key);
                if (record) byId.set(record.id, record);
            }
            const others = [...byId.values()].filter(record => !record.deleted && record.data.timer?.kind === command.kind && record.id !== entry.key);
            if (others.length === 0) return this.beginTimer(entry, command);
            // On window: the textarea that sent Enter is gone by now, and an event from it would reach nothing.
            window.dispatchEvent(new CustomEvent('toast', { detail: {
                message: `A ${command.kind} is already running`,
                actions: [
                    { label: 'Stop it and start', run: () => { others.forEach(record => this.stopRecord(record)); this.beginTimer(entry, command); } },
                    { label: 'Cancel', run: () => {} },
                ],
            } }));
        },

        beginTimer(entry, command) {
            const before = this.recordOf(entry.key);
            if (!before || before.deleted) return;
            const minutes = command.minutes ?? (command.kind === 'pomodoro' ? settings.focus : settings.meditation);
            const text = command.kind === 'meditation' ? 'Meditation' : command.intention ? `Pomodoro: ${command.intention}` : 'Pomodoro';
            this.now = Date.now();
            const after = editRecord(before, { text, timer: newTimer(command.kind, minutes * MINUTE, this.now) }, this.tick());
            entry.text = text;
            this.commit([[before, after]]);
            this.syncOthers([after]);
        },

        setTimer(block, timer) {
            const before = this.recordOf(block.key);
            if (!before || before.deleted) return;
            const after = editRecord(before, { timer }, this.tick());
            this.commit([[before, after]]);
            this.syncOthers([after]);
        },

        // These run in templates, which Alpine may still evaluate once more after the timer is gone.
        timerLabel(block) {
            const { timer } = block;
            if (!timer) return '';
            if (timer.kind === 'meditation') return 'Meditation';
            if (timer.phase !== 'focus') return PHASE_LABELS[timer.phase];
            return intentionOf(block.text) || 'Focus';
        },

        timerRemaining(block) {
            return block.timer ? formatRemaining(remaining(block.timer, this.now)) : '';
        },

        timerPaused(block) {
            return block.timer?.pausedAt !== undefined;
        },

        // A focus phase that has ended waits for its intention to be confirmed or skipped.
        awaitingConfirm(block) {
            return block.timer?.phase === 'focus' && finished(block.timer, this.now);
        },

        intentionOf,

        pauseTimer(block) {
            this.setTimer(block, pause(block.timer, Date.now()));
        },

        resumeTimer(block) {
            this.now = Date.now();
            this.setTimer(block, resume(block.timer, this.now));
        },

        skipPhase(block) {
            this.now = Date.now();
            this.setTimer(block, nextPhase(block.timer, this.now, settings));
        },

        stopTimer(block) {
            const record = this.recordOf(block.key);
            if (record) this.stopRecord(record);
        },

        // Stopping deletes the timer block, wherever it is.
        stopRecord(record) {
            const deleted = deleteRecord(record, this.tick());
            if (this.recordOf(record.id)) this.commit([[record, deleted]]);
            else this.persist(deleted);
            this.show([deleted]);
            this.syncOthers([deleted]);
        },

        async confirmPomodoro(block, intention) {
            const before = this.recordOf(block.key);
            if (!before || before.deleted || !this.awaitingConfirm(block)) return;
            settings = await loadTimerSettings();
            this.now = Date.now();
            const written = this.siblingRecords(block.key, [intention.trim() ? `Pomodoro: ${intention.trim()}` : 'Pomodoro', '= pomodoro 1'], 'above');
            const after = editRecord(before, { timer: nextPhase(before.data.timer, this.now, settings) }, this.tick());
            this.commit([...written, [before, after]]);
            this.refresh();
            this.syncOthers([...written.map(([, record]) => record), after]);
        },

        completeMeditation(block) {
            const before = this.recordOf(block.key);
            if (!before || before.deleted) return;
            const minutes = Number((before.data.timer.durationMs / MINUTE).toFixed(2));
            const after = editRecord(before, { text: 'Meditation' }, this.tick());
            delete after.data.timer;
            block.text = 'Meditation';
            const written = this.siblingRecords(block.key, [`= meditate ${minutes}`], 'below');
            this.commit([[before, after], ...written]);
            this.refresh();
            this.syncOthers([after, ...written.map(([, record]) => record)]);
        },

        openOverlay(block) {
            this.overlayKey = block.key;
            this.lockScreen();
        },

        closeOverlay() {
            this.overlayKey = null;
            this.unlockScreen();
        },

        async lockScreen() {
            if (wakeLock && !wakeLock.released) return;
            try {
                wakeLock = await navigator.wakeLock?.request('screen') ?? null;
            } catch {
                wakeLock = null;
            }
        },

        unlockScreen() {
            wakeLock?.release().catch(() => {});
            wakeLock = null;
        },
    };
}
