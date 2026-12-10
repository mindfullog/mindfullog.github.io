import { allRecords, getMeta, setMeta } from './store.js';
import { syncedLabel } from './last-synced.js';

const KEY = 'lastSynced';

async function record(deviceId) {
    await setMeta(KEY, { ...(await getMeta(KEY)), [deviceId]: new Date().toISOString() });
}

export function syncedIndicator() {
    return {
        label: 'Not synced yet',
        init() {
            window.addEventListener('mindfullog:synced', async ({ detail }) => {
                await record(detail.deviceId);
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
