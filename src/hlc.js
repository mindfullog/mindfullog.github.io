export function format({ wallMs, counter, deviceId }) {
    return `${String(wallMs).padStart(13, '0')}-${String(counter).padStart(4, '0')}-${deviceId}`;
}

export function parse(hlc) {
    const m = /^(\d{13})-(\d{4})-(.+)$/.exec(hlc);
    if (!m) throw new Error(`invalid hlc: ${hlc}`);
    return { wallMs: Number(m[1]), counter: Number(m[2]), deviceId: m[3] };
}

export function compare(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
}

const MAX_COUNTER = 9999;

export function createClock(deviceId, now = Date.now) {
    let wallMs = 0;
    let counter = 0;

    function advance(nextWall, nextCounter) {
        if (nextCounter > MAX_COUNTER) {
            nextWall += 1;
            nextCounter = 0;
        }
        wallMs = nextWall;
        counter = nextCounter;
        return format({ wallMs, counter, deviceId });
    }

    return {
        tick() {
            const pt = now();
            return pt > wallMs ? advance(pt, 0) : advance(wallMs, counter + 1);
        },
        receive(remoteHlc) {
            const remote = parse(remoteHlc);
            const pt = now();
            const next = Math.max(wallMs, remote.wallMs, pt);
            if (next === wallMs && next === remote.wallMs) return advance(next, Math.max(counter, remote.counter) + 1);
            if (next === wallMs) return advance(next, counter + 1);
            if (next === remote.wallMs) return advance(next, remote.counter + 1);
            return advance(next, 0);
        },
    };
}
