// Vault crypto (SPEC §5.1, §4.3): PBKDF2 derives the KEK, AES-KW wraps the DEK, AES-GCM encrypts records.
export const ITERATIONS = 600000;

const subtle = globalThis.crypto.subtle;
const encoder = new TextEncoder();

export function newSalt() {
    return crypto.getRandomValues(new Uint8Array(16));
}

export function newDek() {
    return subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}

async function kek(passphrase, salt, iterations) {
    const material = await subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, material, { name: 'AES-KW', length: 256 }, false, ['wrapKey', 'unwrapKey']);
}

export async function wrapDek(dek, passphrase, salt, iterations = ITERATIONS) {
    return new Uint8Array(await subtle.wrapKey('raw', dek, await kek(passphrase, salt, iterations), 'AES-KW'));
}

// Rejects when the passphrase is wrong: AES-KW checks its integrity value on unwrap.
export async function unwrapDek(wrapped, passphrase, salt, iterations = ITERATIONS, extractable = false) {
    return subtle.unwrapKey('raw', wrapped, await kek(passphrase, salt, iterations), 'AES-KW', 'AES-GCM', extractable, ['encrypt', 'decrypt']);
}

// The plaintext id, type and hlc are authenticated as additional data, so a ciphertext can't be moved to another row.
const bound = ({ id, type, hlc }) => encoder.encode(JSON.stringify([id, type, hlc]));

export async function encryptRecord(dek, record) {
    const { base, deleted, data } = record;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: bound(record) }, dek, encoder.encode(JSON.stringify({ base, deleted, data }))));
    return { iv, ct };
}

export async function decryptRecord(dek, row) {
    return JSON.parse(new TextDecoder().decode(await subtle.decrypt({ name: 'AES-GCM', iv: row.iv, additionalData: bound(row) }, dek, row.ct)));
}

// A copy of the DEK that can encrypt and decrypt but never be exported, for the session store.
export async function nonExtractable(dek) {
    return subtle.importKey('raw', await subtle.exportKey('raw', dek), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
