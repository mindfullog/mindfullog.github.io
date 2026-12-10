// Pairing code (SPEC §6.1): 10 random bytes as Crockford base32, shown as XXXX-XXXX-XXXX-XXXX.
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function base32(bytes) {
    let out = '';
    let bits = 0;
    let value = 0;
    for (const byte of bytes) {
        value = (value << 8) | byte;
        bits += 8;
        while (bits >= 5) {
            out += CROCKFORD[(value >>> (bits - 5)) & 31];
            bits -= 5;
        }
    }
    if (bits > 0) out += CROCKFORD[(value << (5 - bits)) & 31];
    return out;
}

const group = chars => chars.match(/.{4}/g).join('-');

export function generateCode() {
    return group(base32(crypto.getRandomValues(new Uint8Array(10))));
}

export function parseCode(text) {
    const chars = text.toUpperCase().replace(/[-\s]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    if (!/^[0-9A-HJKMNP-TV-Z]{16}$/.test(chars)) throw new Error('Invalid pairing code');
    return group(chars);
}
