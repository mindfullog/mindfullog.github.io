import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { computeVersion } from '../scripts/sw-version.mjs';

const root = new URL('../', import.meta.url);

async function list(dir, keep) {
    const names = await readdir(new URL(dir, root));
    return names.filter(keep).map(name => `${dir}${name}`);
}

async function loadSw() {
    const source = await readFile(new URL('sw.js', root), 'utf8');
    const self = { addEventListener() {} };
    return runInNewContext(`${source}\n;({ VERSION, PRECACHE })`, { self });
}

test('sw.js precaches every file the app loads', async () => {
    const { PRECACHE } = await loadSw();
    const expected = [
        'index.html',
        'manifest.webmanifest',
        ...(await list('src/', n => n.endsWith('.js'))),
        ...(await list('vendor/', n => !n.endsWith('.md'))),
        ...(await list('icons/', n => n.endsWith('.png'))),
    ];
    const missing = expected.filter(file => !PRECACHE.includes(file));
    assert.deepEqual(missing, []);
});

test('sw.js precaches no file that does not exist', async () => {
    const { PRECACHE } = await loadSw();
    for (const file of PRECACHE) {
        await readFile(new URL(file, root));
    }
});

test('sw.js cache name includes VERSION', async () => {
    const source = await readFile(new URL('sw.js', root), 'utf8');
    const { VERSION } = await loadSw();
    assert.ok(VERSION);
    assert.match(source, /CACHE\s*=\s*`[^`]*\$\{VERSION\}[^`]*`/);
});

test('sw.js VERSION matches the precached files; run `npm run sw:version` after changing one', async () => {
    const { VERSION } = await loadSw();
    assert.equal(VERSION, await computeVersion());
});

test('manifest icons are in the precache list', async () => {
    const { PRECACHE } = await loadSw();
    const manifest = JSON.parse(await readFile(new URL('manifest.webmanifest', root), 'utf8'));
    for (const icon of manifest.icons) {
        assert.ok(PRECACHE.includes(icon.src), icon.src);
    }
});
