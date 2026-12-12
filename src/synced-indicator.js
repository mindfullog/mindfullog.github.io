import { allRecords, getMeta, setMeta } from './store.js';
import { syncedLabel } from './last-synced.js';

const KEY = 'lastSynced';
const HIDE_AFTER = 4000;

let recording = Promise.resolve();

function record(deviceId) {
    recording = recording.catch(() => {}).then(async () => {
        await setMeta(KEY, { ...(await getMeta(KEY)), [deviceId]: new Date().toISOString() });
    });
    return recording;
}

export function syncedIndicator() {
    return {
        label: 'Not synced yet',
        shown: false,
        init() {
            window.addEventListener('mindfullog:synced', async ({ detail }) => {
                await record(detail.deviceId);
                window.dispatchEvent(new CustomEvent('mindfullog:last-synced'));
                await this.refresh();
                this.flash();
            });
            window.addEventListener('focus', () => this.refresh());
            setInterval(() => this.refresh(), 15_000);
            this.refresh();
        },
        // On a phone the label is a notice that shows after a sync and hides again.
        flash() {
            this.shown = true;
            clearTimeout(this.hideTimer);
            this.hideTimer = setTimeout(() => { this.shown = false; }, HIDE_AFTER);
        },
        async refresh() {
            const names = Object.fromEntries((await allRecords('device')).map(({ data }) => [data.deviceId, data.name]));
            this.label = syncedLabel(await getMeta(KEY), names, Date.now());
        },
    };
}
