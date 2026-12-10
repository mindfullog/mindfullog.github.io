// Local notifications (SPEC §8.12). Pure rules live here; src/notify.js touches the Notification API.

export const NOTIFY_DEFAULTS = { enabled: false, lead: 10 };

// Node setting, kept in `meta`. A lead that is not a number of minutes of 0 or more keeps the default.
export function notifySettings(stored) {
    const lead = typeof stored?.lead === 'number' ? stored.lead : NaN;
    return {
        enabled: stored?.enabled === true,
        lead: Number.isFinite(lead) && lead >= 0 ? lead : NOTIFY_DEFAULTS.lead,
    };
}

export const canNotify = (settings, permission) => settings?.enabled === true && permission === 'granted';

const PHASE_TITLES = { focus: 'Focus finished', break: 'Break over', long: 'Long break over', meditation: 'Meditation complete' };
const PHASE_BODIES = { focus: 'Time to confirm your intention.', break: 'Back to focus.', long: 'Back to focus.', meditation: 'Well done.' };

// The notification for the end of a timer phase. The tag is the same for the same phase of the same block.
export function phaseEndNotice(timer, blockKey = '') {
    return { title: PHASE_TITLES[timer.phase], body: PHASE_BODIES[timer.phase], tag: `timer:${blockKey}:${timer.startedAt}:${timer.phase}` };
}
