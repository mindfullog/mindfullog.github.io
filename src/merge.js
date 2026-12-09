import { compare } from './hlc.js';
import { orderBetween } from './records.js';
import { parse } from './signifiers.js';

// SPEC §7.3: what to keep when a version `remote` of a record arrives and `local` exists.

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function base32(bytes) {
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

export async function conflictId(id, loserHlc) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${id}|${loserHlc}`));
    return 'conflict:' + base32(new Uint8Array(digest)).slice(0, 26);
}

const body = text => parse(text).rest;

// siblings: live blocks with the same parent on the same page (any version), used to place a conflict block straight
// after the winner. tick() gives a new HLC. Returns { keep, conflict }: keep is the version to store (null when local
// stays), conflict a new block or null.
export async function merge(local, remote, { siblings = [], tick }) {
    if (remote.hlc === local.hlc) return { keep: null, conflict: null };
    const remoteWins = compare(remote.hlc, local.hlc) > 0;
    const [winner, loser] = remoteWins ? [remote, local] : [local, remote];
    const concurrent = remote.base !== local.hlc && local.base !== remote.hlc;
    let conflict = null;
    if (concurrent && remote.type === 'block' && !remote.deleted && !local.deleted && body(remote.data.text) !== body(local.data.text)) {
        const next = siblings
            .filter(block => block.id !== winner.id && block.data.parentId === winner.data.parentId && compare(block.data.order, winner.data.order) > 0)
            .map(block => block.data.order)
            .sort(compare)[0] ?? null;
        conflict = {
            id: await conflictId(winner.id, loser.hlc),
            type: 'block',
            hlc: tick(),
            base: null,
            deleted: false,
            data: { ...loser.data, parentId: winner.data.parentId, pageId: winner.data.pageId, order: orderBetween(winner.data.order, next), conflictOf: winner.id },
        };
    }
    return { keep: remoteWins ? remote : null, conflict };
}
