// Vault crypto (SPEC §5.1, §4.3): PBKDF2 derives the KEK, AES-KW wraps the DEK, AES-GCM encrypts records.
import { parseCode } from './pairing-code.js';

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

export async function encryptValue(dek, bytes) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return { iv, ct: new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, dek, bytes)) };
}

export async function decryptValue(dek, { iv, ct }) {
    return new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv }, dek, ct));
}

// A copy of the DEK that can encrypt and decrypt but never be exported, for the session store.
export async function nonExtractable(dek) {
    return subtle.importKey('raw', await subtle.exportKey('raw', dek), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

// Account and pairing key derivations (SPEC §6, §6.1): HKDF-SHA256 with an empty salt.
const hkdf = async (ikm, info, bytes) => {
    const material = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
    return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: encoder.encode(info) }, material, bytes * 8));
};

const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
const base64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function roomId(accountKey, epoch) {
    return hex(await hkdf(accountKey, `mindfullog/v1/room/${epoch}`, 16));
}

export async function roomPassword(accountKey, epoch) {
    return base64url(await hkdf(accountKey, `mindfullog/v1/room-pw/${epoch}`, 32));
}

export async function pairingKeys(code) {
    const ikm = encoder.encode(parseCode(code));
    return {
        roomId: hex(await hkdf(ikm, 'mindfullog/v1/pair-room', 16)),
        roomPassword: base64url(await hkdf(ikm, 'mindfullog/v1/pair-pw', 32)),
        kmac: await subtle.importKey('raw', await hkdf(ikm, 'mindfullog/v1/pair-mac', 32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']),
        kenc: await subtle.importKey('raw', await hkdf(ikm, 'mindfullog/v1/pair-enc', 32), 'AES-GCM', false, ['encrypt', 'decrypt'])
    };
}

const macInput = (role, nonce, transcript) => encoder.encode(`${role}|${nonce}|${transcript}`);

export async function pairingMac(kmac, role, nonce, transcript) {
    return new Uint8Array(await subtle.sign('HMAC', kmac, macInput(role, nonce, transcript)));
}

export function verifyPairingMac(kmac, mac, role, nonce, transcript) {
    return subtle.verify('HMAC', kmac, mac, macInput(role, nonce, transcript));
}

export async function encryptBundle(kenc, bundle) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return { iv, ct: new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, kenc, encoder.encode(JSON.stringify(bundle)))) };
}

export async function decryptBundle(kenc, { iv, ct }) {
    return JSON.parse(new TextDecoder().decode(await subtle.decrypt({ name: 'AES-GCM', iv }, kenc, ct)));
}
