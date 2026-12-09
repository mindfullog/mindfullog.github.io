import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { zipSync, strToU8 } from '../vendor/fflate.esm.js';
import { exportTree } from '../src/export-tree.js';

const cli = new URL('../cli/mindfullog-commit', import.meta.url).pathname;
const hlc = n => `${String(1765260000000 + n).padStart(13, '0')}-0000-dev`;
const day = { id: 'page:2026-12-09', type: 'page', hlc: hlc(0), base: null, deleted: false, data: { title: '2026-12-09', kind: 'journal', createdAt: 'x' } };
const block = (id, order, text) => ({ id, type: 'block', hlc: hlc(1), base: null, deleted: false, data: { pageId: day.id, parentId: null, order, text, createdAt: 'x' } });

function makeZip(dir, name, records, manifest) {
    const files = exportTree(records, { device: 'laptop', exportedAt: '2026-12-09T10:00:00.000Z' });
    if (manifest !== undefined) files['manifest.json'] = manifest;
    const path = join(dir, name);
    writeFileSync(path, zipSync(Object.fromEntries(Object.entries(files).map(([p, t]) => [p, strToU8(t)]))));
    return path;
}

function makeRepo() {
    const dir = mkdtempSync(join(tmpdir(), 'mfl-repo-'));
    const git = (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', env });
    git('init', '-q');
    git('config', 'user.email', 't@example.com');
    git('config', 'user.name', 't');
    git('commit', '-q', '--allow-empty', '-m', 'init');
    return { dir, git };
}

// The user's global git config (excludes, hooks, signing) must not leak into the test repos.
const env = { ...process.env, MINDFULLOG_DATA_REPO: '', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
const run = (...args) => spawnSync(cli, args, { encoding: 'utf8', env });

test('commits an export, then only the deleted line on the next one', () => {
    const work = mkdtempSync(join(tmpdir(), 'mfl-zip-'));
    const { dir, git } = makeRepo();
    const first = run(makeZip(work, 'a.zip', [day, block('A', 'b', 'keep me'), block('B', 'c', 'delete me')]), '--repo', dir, '--no-push');
    assert.equal(first.status, 0, first.stderr);
    assert.equal(git('log', '-1', '--format=%s').trim(), 'export: laptop 2026-12-09T10:00:00.000Z');
    assert.ok(existsSync(join(dir, 'data/journal/2026/2026-12-09.md')));
    const second = run(makeZip(work, 'b.zip', [day, block('A', 'b', 'keep me')]), '--repo', dir, '--no-push');
    assert.equal(second.status, 0, second.stderr);
    assert.equal(git('diff', 'HEAD~1', '--numstat', '--', 'data/journal').trim(), '0\t1\tdata/journal/2026/2026-12-09.md');
    assert.match(git('diff', 'HEAD~1', '--', 'data/journal'), /^-- delete me/m);
    assert.equal(git('rev-list', '--count', 'HEAD').trim(), '3');
});

test('No changes exits 0 without a commit', () => {
    const work = mkdtempSync(join(tmpdir(), 'mfl-zip-'));
    const { dir, git } = makeRepo();
    const zip = makeZip(work, 'a.zip', [day, block('A', 'b', 'x')]);
    run(zip, '--repo', dir, '--no-push');
    const again = run(zip, '--repo', dir, '--no-push');
    assert.equal(again.status, 0);
    assert.match(again.stdout, /No changes/);
    assert.equal(git('rev-list', '--count', 'HEAD').trim(), '2');
});

test('refuses a dirty repo, a non-repo and a bad manifest', () => {
    const work = mkdtempSync(join(tmpdir(), 'mfl-zip-'));
    const zip = makeZip(work, 'a.zip', [day, block('A', 'b', 'x')]);
    const { dir } = makeRepo();
    writeFileSync(join(dir, 'stray.txt'), 'x');
    const dirty = run(zip, '--repo', dir, '--no-push');
    assert.equal(dirty.status, 1);
    assert.match(dirty.stderr, /uncommitted changes/);
    assert.match(run(zip, '--repo', work, '--no-push').stderr, /not a git work tree/);
    const clean = makeRepo();
    const bad = run(makeZip(work, 'bad.zip', [day], '{\n  "format": 2\n}\n'), '--repo', clean.dir, '--no-push');
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /format must be 1/);
    assert.ok(!existsSync(join(clean.dir, 'data')));
});
