import { allRecords, getDeviceId, getMeta, putRecord } from './store.js';
import { getClock } from './session.js';
import { editRecord } from './records.js';
import { relativeTime } from './last-synced.js';

// One row per device record: this device first, the others by the date they were added. `lastSynced` maps a peer's
// deviceId to the ISO time this node last synced with it (the same data as the nav indicator).
export function deviceRows({ devices, lastSynced, thisId, now }) {
    return devices
        .filter(record => !record.deleted)
        .map(({ data }) => ({
            deviceId: data.deviceId,
            name: data.name,
            added: data.addedAt.slice(0, 10),
            lastSynced: data.deviceId === thisId ? '' : lastSynced[data.deviceId] ? relativeTime(lastSynced[data.deviceId], now) : 'Not synced yet',
            revoked: Boolean(data.revokedAt),
            isThis: data.deviceId === thisId,
        }))
        .sort((a, b) => Number(b.isThis) - Number(a.isThis) || a.added.localeCompare(b.added) || a.deviceId.localeCompare(b.deviceId));
}

export function devicesScreen() {
    return {
        rows: [],
        editing: null,
        draft: '',
        busy: false,
        missed: null,
        confirming: null,
        error: '',

        init() {
            window.addEventListener('mindfullog:synced', () => this.refresh());
            window.addEventListener('hashchange', () => location.hash === '#/devices' && this.refresh());
            this.refresh();
        },

        async refresh() {
            this.rows = deviceRows({ devices: await allRecords('device'), lastSynced: (await getMeta('lastSynced')) ?? {}, thisId: await getDeviceId(), now: Date.now() });
        },

        startRename(row) {
            this.editing = row.deviceId;
            this.draft = row.name;
            this.$nextTick(() => this.$root.querySelector('[data-testid=device-name-input]')?.focus());
        },

        cancelRename() {
            this.editing = null;
        },

        // A rename is a new version of the device record, saved and synced like any other record.
        async saveRename() {
            const name = this.draft.trim();
            const deviceId = this.editing;
            this.editing = null;
            if (!name) return;
            const record = (await allRecords('device')).find(({ data }) => data.deviceId === deviceId);
            if (!record || record.data.name === name) return;
            await putRecord(editRecord(record, { name }, (await getClock([record])).tick()));
            await this.refresh();
        },

        async rotate() {
            await this.run(async () => { this.missed = await (await import('./rotation.js')).rotateKey(); });
        },

        async remove(row) {
            this.confirming = null;
            await this.run(async () => { this.missed = await (await import('./rotation.js')).removeDevice(row.deviceId); });
        },

        async run(action) {
            this.busy = true;
            this.error = '';
            this.missed = null;
            try {
                await action();
            } catch (error) {
                this.error = error.message;
            } finally {
                this.busy = false;
                await this.refresh();
            }
        },
    };
}
