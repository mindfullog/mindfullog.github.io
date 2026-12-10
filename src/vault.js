import { ITERATIONS, newDek, newSalt, wrapDek, unwrapDek, nonExtractable } from './crypto.js';
import { getFixed, setFixed, createVault, refreshSession, deleteDatabase, getMeta, setMeta } from './store.js';

// Log out and Reset node end every open tab of this node, not only the one they were pressed in.
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('mindfullog-vault');
if (channel) channel.onmessage = () => location.reload();
// Node only: an open channel would keep a unit test that imports this module from exiting.
channel?.unref?.();

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const MIN_LENGTH = 12;
export const TIMEOUTS = [['1 hour', HOUR], ['1 day', DAY], ['7 days', 7 * DAY], ['30 days', 30 * DAY]];
const DEFAULT_TIMEOUT = 7 * DAY;

export async function idleTimeout() {
    const value = await getMeta('idleTimeout');
    return TIMEOUTS.some(([, ms]) => ms === value) ? value : DEFAULT_TIMEOUT;
}

export function setIdleTimeout(ms) {
    return setMeta('idleTimeout', ms);
}

// 'setup' (no vault yet), 'locked', or 'open'. An expired session is deleted (SPEC §5.2).
export async function status(now = Date.now()) {
    if (!await getFixed('vault')) return 'setup';
    const session = await getFixed('session');
    if (session && now - session.lastActive < await idleTimeout()) return 'open';
    if (session) await setFixed('session', undefined);
    return 'locked';
}

export function passphraseProblem(passphrase, confirmation) {
    if (passphrase.length < MIN_LENGTH) return `Use at least ${MIN_LENGTH} characters`;
    if (passphrase !== confirmation) return 'The passphrases do not match';
    return '';
}

export function strength(passphrase) {
    const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/].filter(kind => kind.test(passphrase)).length;
    const score = passphrase.length + kinds * 3;
    if (passphrase.length < MIN_LENGTH) return 'Too short';
    return score >= 26 ? 'Strong' : score >= 18 ? 'Fair' : 'Weak';
}

export async function setUp(passphrase) {
    const dek = await newDek();
    const salt = newSalt();
    const wrappedDek = await wrapDek(dek, passphrase, salt);
    return createVault({ salt, iterations: ITERATIONS, wrappedDek, createdAt: Date.now() }, { dek: await nonExtractable(dek), lastActive: Date.now() });
}

async function unwrap(passphrase, extractable) {
    const { salt, iterations, wrappedDek } = await getFixed('vault');
    try {
        return await unwrapDek(wrappedDek, passphrase, salt, iterations, extractable);
    } catch {
        return null;
    }
}

export async function unlock(passphrase) {
    const dek = await unwrap(passphrase, false);
    if (!dek) return false;
    await setFixed('session', { dek, lastActive: Date.now() });
    return true;
}

// Records are not re-encrypted: only the DEK is wrapped again (SPEC §5.3).
export async function changePassphrase(current, next) {
    const dek = await unwrap(current, true);
    if (!dek) return false;
    const vault = await getFixed('vault');
    const salt = newSalt();
    await setFixed('vault', { ...vault, salt, iterations: ITERATIONS, wrappedDek: await wrapDek(dek, next, salt) });
    return true;
}

let ending = false;

export async function logOut() {
    ending = true;
    try {
        await setFixed('session', undefined);
    } finally {
        channel?.postMessage('ended');
        location.reload();
    }
}

export async function resetNode() {
    channel?.postMessage('ended');
    await deleteDatabase();
    location.reload();
}

let touched = 0;

// Input keeps the session alive, written at most once a minute.
export async function touch(now = Date.now()) {
    if (now - touched < MINUTE) return;
    touched = now;
    // The click on Log out also counts as input: never write back a session that is being ended.
    if (ending) return;
    // Input after the timeout must not revive the session: it is deleted and the lock screen shows.
    if (!await refreshSession(now, await idleTimeout())) location.reload();
}

// Locks the open app once the session has expired or was ended in another tab.
export function watchIdle() {
    for (const type of ['keydown', 'pointerdown', 'input']) window.addEventListener(type, () => touch().catch(() => {}), { capture: true, passive: true });
    setInterval(async () => {
        if (await status() !== 'open') location.reload();
    }, MINUTE);
}

export function vaultScreen(mode) {
    return {
        mode,
        passphrase: '',
        confirmation: '',
        error: '',
        busy: false,
        resetting: false,
        resetWord: '',

        get strength() {
            return strength(this.passphrase);
        },

        async submit() {
            this.error = '';
            if (this.mode === 'setup') {
                this.error = passphraseProblem(this.passphrase, this.confirmation);
                if (this.error) return;
            }
            this.busy = true;
            try {
                if (this.mode === 'setup') await setUp(this.passphrase);
                else if (!await unlock(this.passphrase)) {
                    this.error = 'Wrong passphrase';
                    this.passphrase = '';
                    return;
                }
                location.reload();
            } catch (error) {
                this.error = `Something went wrong: ${error.message ?? error}`;
            } finally {
                this.busy = false;
            }
        },

        async reset() {
            if (this.resetWord === 'reset') await resetNode();
        },
    };
}
