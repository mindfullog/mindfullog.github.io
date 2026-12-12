import { generateSecretKey, getPublicKey } from '../vendor/nostr-tools.js';
import { getFixed, setFixed, setMeta, putRecord, getRecord, getDeviceId, sealValue, openValue } from './store.js';
import { getClock } from './session.js';
import { importZip } from './export.js';
import { editRecord } from './records.js';

// SPEC §4.3: the `account` store holds { epoch, accountKeyCt, oldKeys: [{ epoch, keyCt }], deviceSecretCt }, each value
// encrypted with the DEK. Callers get the plaintext: { epoch, accountKey, deviceSecret, oldKeys: [{ epoch, key }] }.
export async function getAccount() {
    const stored = await getFixed('account');
    if (!stored) return null;
    return {
        epoch: stored.epoch,
        accountKey: await openValue(stored.accountKeyCt),
        deviceSecret: await openValue(stored.deviceSecretCt),
        oldKeys: await Promise.all(stored.oldKeys.map(async ({ epoch, keyCt }) => ({ epoch, key: await openValue(keyCt) }))),
    };
}

// With `replace`, a node that already has an account takes the new keys and keeps its device id and records (SPEC §6.4).
export async function joinAccount({ accountKey, epoch, oldKeys = [] }, name, deviceSecret = generateSecretKey(), { replace = false } = {}) {
    const existing = await getAccount();
    if (existing && !replace) throw new Error('This device already has an account');
    const deviceId = await getDeviceId();
    const clock = await getClock();
    const mine = existing && await getRecord(`device:${deviceId}`);
    const pubkey = getPublicKey(deviceSecret);
    await putRecord(mine
        ? editRecord(mine, { name, pubkey }, clock.tick())
        : { id: `device:${deviceId}`, type: 'device', hlc: clock.tick(), base: null, deleted: false, data: { deviceId, name, pubkey, addedAt: new Date().toISOString() } });
    await setMeta('rotated', false);
    await setFixed('account', {
        epoch,
        accountKeyCt: await sealValue(accountKey),
        oldKeys: await Promise.all(oldKeys.map(async ({ epoch, key }) => ({ epoch, keyCt: await sealValue(key) }))),
        deviceSecretCt: await sealValue(deviceSecret),
    });
    return getAccount();
}

// SPEC §6.4: the account key at epoch + 1 replaces the current one, which moves to oldKeys.
export async function rotateAccount({ accountKey, epoch }) {
    // Key rotation clears the in-editor leader, so the default applies again (SPEC §8.15).
    globalThis.localStorage?.removeItem('shortcut-leader');
    globalThis.dispatchEvent?.(new Event('shortcut-leader-reset'));
    const stored = await getFixed('account');
    const current = await getAccount();
    await setFixed('account', {
        ...stored,
        epoch,
        accountKeyCt: await sealValue(accountKey),
        oldKeys: [...stored.oldKeys, { epoch: current.epoch, keyCt: await sealValue(current.accountKey) }],
    });
}

export function createAccount(name) {
    return joinAccount({ accountKey: crypto.getRandomValues(new Uint8Array(32)), epoch: 0 }, name);
}

export function accountScreen() {
    return {
        name: '',
        code: '',
        error: '',
        errors: [],
        busy: false,

        create() {
            return this.run(() => createAccount(this.name.trim()));
        },

        async pair() {
            this.busy = true;
            this.error = '';
            try {
                await (await import('./pairing.js')).pairWithCode(this.code, this.name.trim());
                location.reload();
            } catch (error) {
                this.error = error.message;
                this.busy = false;
            }
        },

        async importExport(event) {
            const file = event.target.files[0];
            event.target.value = '';
            if (!file) return;
            await this.run(async () => {
                const { errors, written } = await importZip(new Uint8Array(await file.arrayBuffer()), { beforeWrite: () => createAccount(this.name.trim()) });
                this.errors = errors;
                if (errors.length > 0) return false;
                try { sessionStorage.setItem('mfl-imported', String(written)); } catch {}
            });
        },

        async run(action) {
            this.busy = true;
            this.error = '';
            this.errors = [];
            try {
                if (await action() !== false) location.reload();
            } catch (error) {
                this.error = `Something went wrong: ${error.message ?? error}`;
            } finally {
                this.busy = false;
            }
        },
    };
}
