import { allRecords, getMeta, setMeta } from './store.js';
import { notifySettings, canNotify, dueSummary, upcomingAlerts } from './notifications.js';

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
        // Android Chrome refuses the constructor; only the service worker can show a notification there.
        try {
            const registration = await navigator.serviceWorker?.getRegistration();
            if (!registration?.active) return false;
            await registration.showNotification(title, { body, tag });
            return true;
        } catch {
            return false;
        }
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

const ALERT_CHECK = 30_000;
const ALERT_GRACE = 5 * 60_000;
// Each event occurrence notifies once per tab.
const alerted = new Set();

async function alertEvents() {
    try {
        const settings = await loadNotifySettings();
        if (!canNotify(settings, permission())) return;
        const due = upcomingAlerts(await allRecords(), { now: new Date(), lead: settings.lead, grace: ALERT_GRACE }).filter(alert => !alerted.has(alert.key));
        for (const alert of due) {
            alerted.add(alert.key);
            await notify({ title: alert.title, body: `Starts at ${alert.at}`, tag: alert.key });
        }
    } catch {}
}

// Runs once the app is open and unlocked: a summary now and whenever the app comes back to the foreground, and event alerts
// on an interval while the app stays open. A change in Settings applies at once.
export function startNotifier() {
    summarise();
    alertEvents();
    setInterval(alertEvents, ALERT_CHECK);
    window.addEventListener('notify-settings', alertEvents);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) summarise();
    });
}
