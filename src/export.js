import { zipSync, unzipSync, strToU8, strFromU8 } from '../vendor/fflate.esm.js';
import { exportTree, importTree } from './export-tree.js';
import { allRecords, getDeviceId, getMeta, setMeta } from './store.js';
import { parseRelays, applyRemote } from './sync.js';
import { loadTimerSettings } from './timer-blocks.js';
import { TIMER_DEFAULTS } from './timers.js';
import { NOTIFY_DEFAULTS } from './notifications.js';
import { loadNotifySettings, saveNotifySettings, requestPermission } from './notify.js';
import { TIMEOUTS, idleTimeout, setIdleTimeout, passphraseProblem, changePassphrase, resetNode } from './vault.js';

const BACKGROUND_MAX = 1600;

const pad = n => String(n).padStart(2, '0');

export function exportName(date) {
    return `mindfullog-export-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}.zip`;
}

export async function buildExport(now = new Date()) {
    const files = exportTree(await allRecords(), { device: await getDeviceId(), exportedAt: now.toISOString() });
    const zip = zipSync(Object.fromEntries(Object.entries(files).map(([path, text]) => [path, strToU8(text)])));
    return { name: exportName(now), zip };
}

function unzip(bytes) {
    try {
        const entries = unzipSync(bytes);
        return Object.fromEntries(Object.entries(entries).filter(([path]) => !path.endsWith('/')).map(([path, data]) => [path, strFromU8(data)]));
    } catch {
        return null;
    }
}

// Returns { errors, written }. Nothing is written unless the whole export is valid.
// beforeWrite runs once the export has passed its checks and before anything is stored.
export async function importZip(bytes, { beforeWrite } = {}) {
    const files = unzip(bytes);
    if (!files) return { errors: ['Not a zip file'], written: 0 };
    const { records, errors } = importTree(files);
    if (errors.length) return { errors, written: 0 };
    await beforeWrite?.();
    const written = await applyRemote(records);
    return { errors: [], written: written.length };
}

export function settingsScreen() {
    return {
        busy: false,
        errors: [],
        message: '',
        timers: { ...TIMER_DEFAULTS },
        notifications: { ...NOTIFY_DEFAULTS },
        notifyDenied: false,
        timeouts: TIMEOUTS,
        idleTimeout: 0,
        relays: '',
        current: '',
        next: '',
        nextConfirm: '',
        passphraseMessage: '',
        resetWord: '',
        theme: 'system',
        accent: 'blue',
        hue: 210,
        background: 'none',
        hasBackgroundImage: false,
        backgroundMessage: '',

        async init() {
            try {
                const written = sessionStorage.getItem('mfl-imported');
                if (written !== null) this.message = `Imported ${written} records`;
                sessionStorage.removeItem('mfl-imported');
            } catch {}
            this.timers = await loadTimerSettings();
            this.notifications = await loadNotifySettings();
            this.idleTimeout = await idleTimeout();
            this.relays = ((await getMeta('relays')) ?? []).join('\n');
            this.theme = appearance.read('theme') ?? 'system';
            this.accent = appearance.read('accent') ?? 'blue';
            this.hue = Number(appearance.read('accent-hue')) || 210;
            this.background = appearance.read('background') ?? 'none';
            this.hasBackgroundImage = appearance.read('background-image') !== null;
        },

        // Per-device look, kept in localStorage by src/appearance.js so index.html applies it before first paint.
        saveTheme() {
            appearance.set('theme', this.theme === 'system' ? null : this.theme);
        },

        saveAccent() {
            if (this.accent === 'custom') appearance.set('accent-hue', String(this.hue));
            appearance.set('accent', this.accent === 'blue' ? null : this.accent);
        },

        saveHue() {
            appearance.set('accent-hue', String(this.hue));
        },

        saveBackground() {
            this.backgroundMessage = '';
            appearance.set('background', this.background === 'none' ? null : this.background);
        },

        // The picture is scaled down to a JPEG so it fits in localStorage, which index.html reads before first paint.
        async chooseBackgroundImage(event) {
            const file = event.target.files[0];
            event.target.value = '';
            if (!file) return;
            this.backgroundMessage = '';
            let bitmap;
            try {
                bitmap = await createImageBitmap(file);
            } catch {
                this.backgroundMessage = 'That file is not an image this browser can read';
                return;
            }
            const scale = Math.min(1, BACKGROUND_MAX / Math.max(bitmap.width, bitmap.height));
            const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
            canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            bitmap.close();
            if (!appearance.set('background-image', canvas.toDataURL('image/jpeg', 0.8))) {
                this.backgroundMessage = 'The image is too large to keep on this device';
                return;
            }
            this.hasBackgroundImage = true;
            this.background = 'image';
            this.saveBackground();
        },

        saveIdleTimeout() {
            return setIdleTimeout(this.idleTimeout);
        },

        async changePassphrase() {
            this.passphraseMessage = passphraseProblem(this.next, this.nextConfirm);
            if (this.passphraseMessage) return;
            this.busy = true;
            try {
                const changed = await changePassphrase(this.current, this.next);
                this.passphraseMessage = changed ? 'Passphrase changed' : 'The current passphrase is wrong';
                if (changed) this.current = this.next = this.nextConfirm = '';
            } finally {
                this.busy = false;
            }
        },

        resetNode() {
            if (this.resetWord === 'reset') return resetNode();
        },

        // Node settings: kept in `meta`, never synced (SPEC §4.3). A value that is not a positive number keeps the default.
        async saveTimers() {
            const timers = { autoStart: Boolean(this.timers.autoStart) };
            for (const key of ['focus', 'break', 'longBreak', 'meditation']) timers[key] = this.timers[key] > 0 ? this.timers[key] : TIMER_DEFAULTS[key];
            this.timers = timers;
            try { await setMeta('timers', timers); } catch {}
            window.dispatchEvent(new CustomEvent('timer-settings', { detail: timers }));
        },

        // Permission is asked only when the toggle goes on; a refusal turns it back off.
        async toggleNotifications() {
            this.notifyDenied = false;
            if (this.notifications.enabled && await requestPermission() !== 'granted') {
                this.notifications.enabled = false;
                this.notifyDenied = true;
            }
            await this.saveNotifications();
        },

        async saveNotifications() {
            this.notifications = await saveNotifySettings(this.notifications);
        },

        async saveRelays() {
            try { await setMeta('relays', parseRelays(this.relays)); } catch {}
        },

        async exportData() {
            this.busy = true;
            try {
                const { name, zip } = await buildExport();
                const url = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
                const link = Object.assign(document.createElement('a'), { href: url, download: name });
                link.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                this.message = `Exported ${name}`;
            } finally {
                this.busy = false;
            }
        },

        async importData(event) {
            const file = event.target.files[0];
            event.target.value = '';
            if (!file) return;
            this.busy = true;
            this.errors = [];
            this.message = '';
            try {
                const { errors, written } = await importZip(new Uint8Array(await file.arrayBuffer()));
                this.errors = errors;
                if (errors.length === 0) {
                    try { sessionStorage.setItem('mfl-imported', String(written)); } catch {}
                    location.reload();
                }
            } catch (error) {
                this.errors = [String(error.message ?? error)];
            } finally {
                this.busy = false;
            }
        },
    };
}
