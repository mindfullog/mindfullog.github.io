import { allRecords, getMeta, setMeta } from './store.js';
import { syncedLabel } from './last-synced.js';

const KEY = 'lastSynced';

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
        init() {
            window.addEventListener('mindfullog:synced', async ({ detail }) => {
                await record(detail.deviceId);
                window.dispatchEvent(new CustomEvent('mindfullog:last-synced'));
                this.refresh();
            });
            window.addEventListener('focus', () => this.refresh());
            setInterval(() => this.refresh(), 15_000);
            this.refresh();
        },
        async refresh() {
            const names = Object.fromEntries((await allRecords('device')).map(({ data }) => [data.deviceId, data.name]));
            this.label = syncedLabel(await getMeta(KEY), names, Date.now());
        },
    };
}
