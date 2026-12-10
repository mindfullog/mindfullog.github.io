import { allRecords, getMeta, setMeta } from './store.js';
import { notifySettings, canNotify, dueSummary } from './notifications.js';

export async function loadNotifySettings() {
    try {
        return notifySettings(await getMeta('notifications'));
    } catch {
        return notifySettings(undefined);
    }
}

export async function saveNotifySettings(settings) {
    const saved = notifySettings(settings);
    try { await setMeta('notifications', saved); } catch {}
    window.dispatchEvent(new CustomEvent('notify-settings', { detail: saved }));
    return saved;
}

export const permission = () => (typeof Notification === 'undefined' ? undefined : Notification.permission);

// Asks only when the user turns notifications on. Resolves to the permission.
export async function requestPermission() {
    if (typeof Notification === 'undefined') return undefined;
    try { return await Notification.requestPermission(); } catch { return Notification.permission; }
}

// Raises one local notification when the setting is on and permission is granted. Returns whether it did.
export async function notify({ title, body, tag }) {
    if (!canNotify(await loadNotifySettings(), permission())) return false;
    try {
        new Notification(title, { body, tag });
        return true;
    } catch {
        return false;
    }
}

const SUMMARY_GAP = 30 * 60_000;

// What is due today and soon, at most once per 30 minutes on this device.
async function summarise() {
    try {
        const now = Date.now();
        if (now - ((await getMeta('lastSummary')) ?? 0) < SUMMARY_GAP) return;
        if (!canNotify(await loadNotifySettings(), permission())) return;
        const summary = dueSummary(await allRecords(), new Date(now));
        if (!summary) return;
        await setMeta('lastSummary', now);
        await notify({ ...summary, tag: 'summary' });
    } catch {}
}

// Runs once the app is open and unlocked: a summary now and whenever the app comes back to the foreground.
export function startNotifier() {
    summarise();
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) summarise();
    });
}
