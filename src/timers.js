// Pomodoro and meditation timers (SPEC §8.9). A timer is { kind, startedAt, durationMs, pausedAt?, pausedMs, phase, cycle },
// stored on its block. Time left is always computed from these timestamps, never by counting ticks.

const MINUTE = 60_000;

// Node settings, in minutes.
export const TIMER_DEFAULTS = { focus: 25, break: 5, longBreak: 15, autoStart: true, meditation: 10 };

const COMMAND = /^\/(pomo|med)(?:\s+(\d+(?:\.\d+)?)(?=\s|$))?(?:\s+(.*?))?\s*$/;

// `/pomo [minutes] [intention]` or `/med [minutes]`; `minutes` is null when not given.
export function parseCommand(text) {
    const match = COMMAND.exec(text.trim());
    if (!match) return null;
    const minutes = match[2] === undefined ? null : Number(match[2]);
    if (minutes === 0) return null;
    return { kind: match[1] === 'pomo' ? 'pomodoro' : 'meditation', minutes, intention: match[3] ?? '' };
}

export function startTimer(kind, durationMs, now) {
    return { kind, startedAt: now, durationMs, pausedMs: 0, phase: kind === 'pomodoro' ? 'focus' : 'meditation', cycle: 1 };
}

export function remaining(timer, now) {
    const elapsed = (timer.pausedAt ?? now) - timer.startedAt - timer.pausedMs;
    return Math.max(0, timer.durationMs - elapsed);
}

export function finished(timer, now) {
    return remaining(timer, now) === 0;
}

export function pause(timer, now) {
    return timer.pausedAt === undefined ? { ...timer, pausedAt: now } : timer;
}

export function resume(timer, now) {
    if (timer.pausedAt === undefined) return timer;
    const { pausedAt, ...rest } = timer;
    return { ...rest, pausedMs: timer.pausedMs + now - pausedAt };
}

// focus → break → focus …, with a long break after every 4th focus. Without auto-start, the new phase waits paused.
export function nextPhase(timer, now, settings) {
    const [phase, cycle, minutes] = timer.phase === 'focus'
        ? (timer.cycle % 4 === 0 ? ['long', timer.cycle, settings.longBreak] : ['break', timer.cycle, settings.break])
        : ['focus', timer.cycle + 1, settings.focus];
    const next = { kind: timer.kind, startedAt: now, durationMs: minutes * MINUTE, pausedMs: 0, phase, cycle };
    return settings.autoStart ? next : { ...next, pausedAt: now };
}

export function formatRemaining(ms) {
    const seconds = Math.ceil(ms / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function intentionOf(text) {
    return text.replace(/^Pomodoro:?\s*/, '');
}
