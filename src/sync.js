import { compare } from './hlc.js';
import { merge } from './merge.js';
import { validate } from './records.js';
import { allRecords, getRecord, putRecords, onWrite } from './store.js';
import { getClock, remember, sync as showRecords } from './session.js';
import { searchIndex } from './search.js';
import { roomId, roomPassword } from './crypto.js';

const APP_ID = 'mindfullog.github.io';
const BATCH = 200;

export function parseRelays(text) {
    return text.split('\n').map(line => line.trim()).filter(Boolean);
}

export function roomConfig(relays, password) {
    const config = { appId: APP_ID };
    if (password) config.password = password;
    if (relays.length) config.relayConfig = { urls: relays };
    return config;
}

export function digest(records) {
    return Object.fromEntries(records.map(record => [record.id, record.hlc]));
}

// SPEC §7.4: ids whose version the peer has newer, or that are missing here.
export function wantIds(local, remote) {
    return Object.entries(remote).filter(([id, hlc]) => !(id in local) || compare(hlc, local[id]) > 0).map(([id]) => id);
}

export function batches(list, size) {
    const out = [];
    for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
    return out;
}

function valid(record) {
    try {
        validate(record);
        return true;
    } catch {
        return false;
    }
}

// SPEC §7.3: merges received records into the store, moves the clock forward and shows the winners on every screen
// without moving focus. Received records are forwarded to the peers other than `from`. Returns the records written.
export async function applyRemote(records, { from } = {}) {
    records = records.filter(valid);
    if (records.length === 0) return [];
    const clock = await getClock(records);
    let blocks;
    const writes = [];
    for (const remote of records) {
        const mine = await getRecord(remote.id);
        if (!mine) {
            writes.push(remote);
            continue;
        }
        blocks ??= (await allRecords('block')).filter(block => !block.deleted);
        const siblings = blocks.filter(block => block.data.pageId === remote.data?.pageId);
        const { keep, conflict } = await merge(mine, remote, { siblings, tick: () => clock.tick() });
        if (keep) writes.push(keep);
        if (conflict) writes.push(conflict);
    }
    if (writes.length === 0) return [];
    await putRecords(writes, { silent: true });
    writes.forEach(record => {
        remember(record);
        searchIndex.upsert(record);
    });
    showRecords(writes);
    // A conflict block is new here, so the sender gets it too.
    broadcast(writes.filter(record => records.includes(record)), from);
    broadcast(writes.filter(record => !records.includes(record)));
    announce(writes.map(record => record.id));
    return writes;
}

let room = null;
const actions = {};
const peers = new Map();

function sendRecords(records, peerId) {
    batches(records, BATCH).forEach(batch => actions.recs.send(batch, { target: peerId }));
}

function broadcast(records, except) {
    if (!room) return;
    for (const peerId of peers.keys()) if (peerId !== except) sendRecords(records, peerId);
}

// Sends the records with these ids to every peer.
export async function localWrite(ids) {
    if (!room || peers.size === 0) return;
    broadcast((await Promise.all(ids.map(id => getRecord(id)))).filter(Boolean));
}

function synced(peerId) {
    const deviceId = peers.get(peerId);
    if (deviceId) window.dispatchEvent(new CustomEvent('mindfullog:synced', { detail: { deviceId } }));
}

// Joins the sync room of the account's epoch. account is { accountKey, epoch } from getAccount().
export async function startSync({ account, deviceId, relays = [] }) {
    if (room) return;
    const { joinRoom } = await import('../vendor/trystero-nostr.js');
    const joined = joinRoom(roomConfig(relays, await roomPassword(account.accountKey, account.epoch)), await roomId(account.accountKey, account.epoch));
    room = joined;
    for (const name of ['hello', 'want', 'recs']) actions[name] = joined.makeAction(name);
    document.documentElement.dataset.syncRoom = 'joined';

    actions.hello.onMessage = async (hello, { peerId }) => {
        if (hello.epoch !== account.epoch) return;
        peers.set(peerId, hello.deviceId);
        const want = wantIds(digest(await allRecords()), hello.digest);
        if (want.length > 0) actions.want.send(want, { target: peerId });
        else synced(peerId);
    };
    actions.want.onMessage = async (ids, { peerId }) => {
        sendRecords((await Promise.all(ids.map(id => getRecord(id)))).filter(Boolean), peerId);
    };
    actions.recs.onMessage = async (records, { peerId }) => {
        await applyRemote(records, { from: peerId });
        synced(peerId);
    };
    joined.onPeerJoin = async peerId => {
        peers.set(peerId, null);
        actions.hello.send({ deviceId, epoch: account.epoch, digest: digest(await allRecords()) }, { target: peerId });
    };
    joined.onPeerLeave = peerId => peers.delete(peerId);
}

export function stopSync() {
    delete document.documentElement.dataset.syncRoom;
    room?.leave();
    room = null;
    peers.clear();
}

// SPEC §7.5: tabs tell each other about changed records on a BroadcastChannel; the leader tab sends them to the peers.
let channel = null;
let leader = false;

export function isLeader() {
    return leader;
}

function announce(ids) {
    channel?.postMessage({ ids });
}

async function showIds(ids) {
    const records = (await Promise.all(ids.map(id => getRecord(id)))).filter(Boolean);
    records.forEach(record => {
        remember(record);
        searchIndex.upsert(record);
    });
    showRecords(records);
}

export function startTabs(options) {
    channel = new BroadcastChannel('mindfullog');
    channel.onmessage = async ({ data: { ids } }) => {
        await showIds(ids);
        if (leader) localWrite(ids);
    };
    onWrite(ids => {
        announce(ids);
        if (leader) localWrite(ids);
    });
    navigator.locks.request('mindfullog-sync', () => {
        leader = true;
        startSync(options).catch(() => {});
        return new Promise(() => {});
    });
}
