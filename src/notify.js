import { getMeta, setMeta } from './store.js';
import { notifySettings, canNotify } from './notifications.js';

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
