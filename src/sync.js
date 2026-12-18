import { compare, parse } from './hlc.js';
import { merge } from './merge.js';
import { validate } from './records.js';
import { allRecords, getRecord, putRecords, onWrite } from './store.js';
import { getClock, remember, sync as showRecords } from './session.js';
import { searchIndex } from './search.js';
import { roomId, roomPassword } from './crypto.js';
import { signHello, verifyHello } from './commands.js';
import { connectionTranscript } from './dtls.js';

const APP_ID = 'mindfullog.github.io';
const BATCH = 200;

export function parseRelays(text) {
    return text.split('\n').map(line => line.trim()).filter(Boolean);
}

// Trystero's own pool minus relays found dead or rate-limiting, steadiest first. Order matters: every device takes the
// first healthy ones, so devices on the same list meet on the same relays.
export const DEFAULT_RELAYS = [
    'nos.lol', 'cdn.satellite.earth', 'nostr.rblb.it', 'nostr.stakey.net', 'relay.agentry.com', 'relay.bitmacro.cloud',
    'relay.degmods.com', 'relay.flashapp.me', 'relay.kaleidoswap.com', 'relay.hackshed.dev', 'relay.nostr.blockhenge.com',
    'relay.nostrmap.net', 'relay-dev.gulugulu.moe', 'nostr.christiansass.de', 'nostr.red5d.dev', 'relay.grigic.org',
    'relay.nostr.dev.br', 'nostrcity-club.fly.dev', 'bendernostur.duckdns.org:8443',
].map(host => `wss://${host}`);
const RELAY_COUNT = 5;
const PROBE_MS = 4000;

export function probeRelay(url, timeoutMs = PROBE_MS) {
    return new Promise(resolve => {
        let socket;
        try {
            socket = new WebSocket(url);
        } catch {
            return resolve(false);
        }
        const done = ok => {
            clearTimeout(timer);
            socket.onopen = socket.onerror = null;
            try { socket.close(); } catch {}
            resolve(ok);
        };
        const timer = setTimeout(() => done(false), timeoutMs);
        socket.onopen = () => done(true);
        socket.onerror = () => done(false);
    });
}

// The first `count` relays of `candidates` (the Relays setting, else DEFAULT_RELAYS) that accept a connection, in list
// order. Probes only as many as still needed at a time. None reachable leaves the list as is for Trystero to retry.
export async function pickRelays(candidates, { count = RELAY_COUNT, probe = probeRelay } = {}) {
    const list = candidates.length ? candidates : DEFAULT_RELAYS;
    const healthy = [];
    for (let i = 0; i < list.length && healthy.length < count;) {
        const next = list.slice(i, i + count - healthy.length);
        i += next.length;
        const results = await Promise.all(next.map(url => probe(url)));
        healthy.push(...next.filter((_, k) => results[k]));
        const down = next.filter((_, k) => !results[k]);
        if (down.length) console.warn('sync: relay unreachable, trying another:', down.join(', '));
    }
    return healthy.length ? healthy : list.slice(0, count);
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

const BULK = 50;

async function localVersions(ids) {
    const found = ids.length > BULK
        ? new Map((await allRecords()).map(record => [record.id, record]))
        : new Map((await Promise.all(ids.map(id => getRecord(id)))).filter(Boolean).map(record => [record.id, record]));
    return found;
}

export const isDigest = value => value !== null && typeof value === 'object' && !Array.isArray(value) && Object.values(value).every(hlc => typeof hlc === 'string');
export const isIdList = value => Array.isArray(value) && value.every(id => typeof id === 'string');
export const isRecordList = value => Array.isArray(value) && value.every(record => record !== null && typeof record === 'object');

// SPEC §7.3: merges received records into the store, moves the clock forward and shows the winners on every screen
// without moving focus. Received records are forwarded to the peers other than `from`. Returns the records written.
export async function applyRemote(records, { from } = {}) {
    records = records.filter(valid);
    if (records.length === 0) return [];
    const local = await localVersions(records.map(record => record.id));
    const clock = await getClock([...records, ...local.values()]);
    let blocks;
    const writes = [];
    for (const remote of records) {
        const mine = local.get(remote.id);
        if (!mine) {
            writes.push(remote);
            continue;
        }
        if (compare(remote.hlc, mine.hlc) < 0 && parse(remote.hlc).deviceId === parse(mine.hlc).deviceId) continue;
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
    const received = new Set(records);
    broadcast(writes.filter(record => received.has(record)), from);
    broadcast(writes.filter(record => !received.has(record)));
    announce(writes.map(record => record.id));
    return writes;
}

let room = null;
// The running sync session: set as soon as startSync begins so that stopSync can cancel one still waiting on an await.
let session = null;
let syncOptions = null;
const actions = {};
// peerId -> deviceId once the peer's signed hello checked out for this connection, else null.
const peers = new Map();
// peerId -> the signed hello of a peer that is not verified yet: its device record may still be on its way.
const unverified = new Map();

const guarded = handler => async (message, { peerId }) => {
    try {
        await handler(message, peerId);
    } catch (error) {
        console.warn('sync: message from a peer failed', error?.message);
    }
};

function sendRecords(records, peerId) {
    return Promise.all(batches(records, BATCH).map(batch => actions.recs.send(batch, { target: peerId })));
}

function broadcast(records, except) {
    if (!room) return;
    for (const peerId of peers.keys()) {
        if (peerId !== except) sendRecords(records, peerId).catch(error => console.warn('sync: send failed', error?.message));
    }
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
    if (session) return;
    const mine = session = { oldRooms: [] };
    syncOptions = { deviceId, relays };
    const [{ joinRoom }, password, id, picked] = await Promise.all([import('../vendor/trystero-nostr.js'), roomPassword(account.accountKey, account.epoch), roomId(account.accountKey, account.epoch), pickRelays(relays)]);
    if (session !== mine) return;
    const joined = joinRoom(roomConfig(picked, password), id);
    room = joined;
    for (const name of ['hello', 'want', 'recs', 'cmd']) actions[name] = joined.makeAction(name);
    document.documentElement.dataset.syncRoom = 'joined';

    const transcriptOf = peerId => connectionTranscript(joined.getPeers()[peerId]);

    actions.cmd.onMessage = guarded(async (command, peerId) => (await import('./rotation.js')).onCommand(command, reply => actions.cmd.send(reply, { target: peerId })));
    // A peer counts as the device it claims once its signed hello checks out for this connection.
    const verifyPeer = async peerId => {
        if (!unverified.has(peerId)) return;
        try {
            const deviceId = verifyHello(unverified.get(peerId), await allRecords('device'), transcriptOf(peerId));
            if (deviceId && peers.has(peerId)) {
                peers.set(peerId, deviceId);
                unverified.delete(peerId);
            }
        } catch {}
    };

    actions.hello.onMessage = guarded(async (hello, peerId) => {
        if (hello === null || typeof hello !== 'object' || hello.epoch !== account.epoch || !isDigest(hello.digest)) return;
        peers.set(peerId, null);
        unverified.set(peerId, hello.auth);
        await verifyPeer(peerId);
        const want = wantIds(digest(await allRecords()), hello.digest);
        if (want.length > 0) await actions.want.send(want, { target: peerId });
        else synced(peerId);
    });
    actions.want.onMessage = guarded(async (ids, peerId) => {
        if (!isIdList(ids)) return;
        await sendRecords((await Promise.all(ids.map(id => getRecord(id)))).filter(Boolean), peerId);
    });
    actions.recs.onMessage = guarded(async (records, peerId) => {
        if (!isRecordList(records)) return;
        await applyRemote(records, { from: peerId });
        await verifyPeer(peerId);
        synced(peerId);
    });
    joined.onPeerJoin = async peerId => {
        peers.set(peerId, null);
        try {
            const auth = signHello(account.deviceSecret, { from: deviceId, transcript: transcriptOf(peerId) });
            await actions.hello.send({ deviceId, epoch: account.epoch, digest: digest(await allRecords()), auth }, { target: peerId });
        } catch (error) {
            console.warn('sync: hello failed', error?.message);
        }
    };
    joined.onPeerLeave = peerId => {
        peers.delete(peerId);
        unverified.delete(peerId);
    };
    for (const old of account.oldKeys) listenInOldRoom(old, picked, joinRoom, mine).catch(error => console.warn('sync: old room failed', error?.message));
}

// SPEC §6.5 step 4: a node left behind at `epoch` still says hello in that room; the answer tells it what happened.
async function listenInOldRoom({ epoch, key }, relays, joinRoom, mine) {
    const [password, id] = await Promise.all([roomPassword(key, epoch), roomId(key, epoch)]);
    if (session !== mine) return;
    const old = joinRoom(roomConfig(relays, password), id);
    mine.oldRooms.push(old);
    const cmd = old.makeAction('cmd');
    old.makeAction('hello').onMessage = guarded(async (hello, peerId) => {
        if (typeof hello?.deviceId !== 'string') return;
        const command = await (await import('./rotation.js')).answerOldRoom(hello.deviceId);
        if (command) await cmd.send(command, { target: peerId });
    });
}

export function stopSync() {
    room?.leave();
    session?.oldRooms.forEach(old => old.leave());
    room = null;
    session = null;
    peers.clear();
    unverified.clear();
}

// Leaves the current room and joins the one of `account`'s epoch.
export async function restartSync(account) {
    stopSync();
    await startSync({ ...syncOptions, account });
}

// The device ids of the connected peers that proved who they are.
export const connectedDeviceIds = () => [...peers.values()].filter(Boolean);

export const otherTabError = what => new Error(`${what} runs in one tab only. Close the other Mindfullog tabs and try again.`);

export function requireLeader(what) {
    if (!leader) throw otherTabError(what);
}

// Sends a signed command to the connected peers that belong to `deviceId`. Resolves to whether any peer got it.
export async function sendCommand(command, deviceId) {
    const targets = [...peers].filter(([, id]) => id === deviceId).map(([peerId]) => peerId);
    await Promise.all(targets.map(peerId => actions.cmd.send(command, { target: peerId })));
    return targets.length > 0;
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
    if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel('mindfullog');
        channel.onmessage = async ({ data: { ids } }) => {
            await showIds(ids);
            if (leader) localWrite(ids);
        };
    }
    onWrite(ids => {
        announce(ids);
        if (leader) localWrite(ids);
    });
    const lead = () => {
        leader = true;
        import('./account.js').then(({ getAccount }) => getAccount()).then(account => startSync({ ...options, account })).catch(error => console.warn('sync: could not start', error?.message));
    };
    if (!navigator.locks) return lead();
    navigator.locks.request('mindfullog-sync', () => {
        lead();
        return new Promise(() => {});
    });
}
