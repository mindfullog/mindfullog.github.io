import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const outDir = fileURLToPath(new URL('../icons/', import.meta.url));
const accent = [10, 98, 214];
const white = [255, 255, 255];

const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});

function crc32(buf) {
    let c = 0xffffffff;
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length, 0);
    head.write(type, 4, 'ascii');
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
    return Buffer.concat([head, data, crc]);
}

function png(size, pixel) {
    const rows = Buffer.alloc(size * (size * 3 + 1));
    for (let y = 0; y < size; y++) {
        const row = y * (size * 3 + 1);
        for (let x = 0; x < size; x++) rows.set(pixel(x / size, y / size), row + 1 + x * 3);
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(size, 0);
    ihdr.writeUInt32BE(size, 4);
    ihdr.set([8, 2, 0, 0, 0], 8);
    return Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk('IHDR', ihdr),
        chunk('IDAT', deflateSync(rows)),
        chunk('IEND', Buffer.alloc(0)),
    ]);
}

// White ring on the accent colour. `radius` is the ring's outer radius as a fraction of the icon width.
const ring = radius => (u, v) => {
    const d = Math.hypot(u - 0.5, v - 0.5);
    return d <= radius && d >= radius * 0.62 ? white : accent;
};

mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}icon-192.png`, png(192, ring(0.3)));
writeFileSync(`${outDir}icon-512.png`, png(512, ring(0.3)));
// Maskable icons keep the artwork inside the central 80% safe zone.
writeFileSync(`${outDir}icon-maskable-512.png`, png(512, ring(0.24)));
