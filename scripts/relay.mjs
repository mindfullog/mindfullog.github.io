// A minimal Nostr relay (NIP-01 subset) for end-to-end tests: Trystero signals through it, so two browser contexts
// pair and sync without the internet. No signature checks, nothing written to disk. Usage: RELAY_PORT=7447 node scripts/relay.mjs
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';

const port = Number(process.env.RELAY_PORT) || 7447;
const stored = [];
const clients = new Set();

function frame(text) {
    const payload = Buffer.from(text);
    const length = payload.length;
    const header = length < 126 ? Buffer.from([0x81, length])
        : length < 65536 ? Buffer.from([0x81, 126, length >> 8, length & 255])
        : Buffer.concat([Buffer.from([0x81, 127]), (() => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(length)); return b; })()]);
    return Buffer.concat([header, payload]);
}

function matches(filter, event) {
    if (filter.ids && !filter.ids.includes(event.id)) return false;
    if (filter.kinds && !filter.kinds.includes(event.kind)) return false;
    if (filter.authors && !filter.authors.includes(event.pubkey)) return false;
    if (filter.since && event.created_at < filter.since) return false;
    if (filter.until && event.created_at > filter.until) return false;
    return Object.entries(filter).filter(([key]) => key.startsWith('#'))
        .every(([key, values]) => event.tags.some(([name, value]) => name === key.slice(1) && values.includes(value)));
}

function handle(client, message) {
    const [type, ...rest] = JSON.parse(message);
    if (type === 'EVENT') {
        const [event] = rest;
        if (event.kind < 20000 || event.kind >= 30000) stored.push(event);
        client.send(JSON.stringify(['OK', event.id, true, '']));
        clients.forEach(other => other.subs.forEach((filters, subId) => {
            if (filters.some(filter => matches(filter, event))) other.send(JSON.stringify(['EVENT', subId, event]));
        }));
    } else if (type === 'REQ') {
        const [subId, ...filters] = rest;
        client.subs.set(subId, filters);
        stored.filter(event => filters.some(filter => matches(filter, event)))
            .forEach(event => client.send(JSON.stringify(['EVENT', subId, event])));
        client.send(JSON.stringify(['EOSE', subId]));
    } else if (type === 'CLOSE') {
        client.subs.delete(rest[0]);
    }
}

const server = createServer((req, res) => res.writeHead(200, { 'content-type': 'text/plain' }).end('relay'));
server.on('upgrade', (req, socket) => {
    const accept = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    const client = { subs: new Map(), send: text => socket.writable && socket.write(frame(text)) };
    clients.add(client);
    let buffer = Buffer.alloc(0);
    let parts = [];
    socket.on('data', chunk => {
        buffer = Buffer.concat([buffer, chunk]);
        for (;;) {
            if (buffer.length < 2) return;
            const fin = buffer[0] & 0x80;
            const opcode = buffer[0] & 0x0f;
            let length = buffer[1] & 0x7f;
            let offset = 2;
            if (length === 126) {
                if (buffer.length < 4) return;
                length = buffer.readUInt16BE(2);
                offset = 4;
            } else if (length === 127) {
                if (buffer.length < 10) return;
                length = Number(buffer.readBigUInt64BE(2));
                offset = 10;
            }
            const masked = buffer[1] & 0x80;
            const end = offset + (masked ? 4 : 0) + length;
            if (buffer.length < end) return;
            const mask = masked ? buffer.subarray(offset, offset + 4) : null;
            const payload = Buffer.from(buffer.subarray(end - length, end));
            if (mask) for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
            buffer = buffer.subarray(end);
            if (opcode === 0x8) return socket.end(Buffer.from([0x88, 0]));
            if (opcode === 0x9) {
                socket.write(Buffer.concat([Buffer.from([0x8a, payload.length]), payload]));
                continue;
            }
            if (opcode === 0x1 || opcode === 0x0) {
                parts.push(payload);
                if (!fin) continue;
                const text = Buffer.concat(parts).toString();
                parts = [];
                try {
                    handle(client, text);
                } catch {
                    client.send(JSON.stringify(['NOTICE', 'invalid message']));
                }
            }
        }
    });
    const drop = () => clients.delete(client);
    socket.on('close', drop);
    socket.on('error', drop);
});
server.listen(port, '127.0.0.1', () => console.log(`relay on ws://localhost:${port}`));
