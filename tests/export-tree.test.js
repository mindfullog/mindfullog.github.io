import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exportTree, importTree } from '../src/export-tree.js';

const hlc = n => `${String(1765260000000 + n).padStart(13, '0')}-0000-dev`;
const page = (title, kind = 'journal', n = 0) => ({ id: `page:${title.toLowerCase()}`, type: 'page', hlc: hlc(n), base: null, deleted: false, data: { title, kind, createdAt: '2026-12-09T09:00:00.000Z' } });
const block = (id, pageId, parentId, order, text, n = 1) => ({ id, type: 'block', hlc: hlc(n), base: n > 1 ? hlc(n - 1) : null, deleted: false, data: { pageId, parentId, order, text, createdAt: '2026-12-09T09:00:00.000Z' } });
const meta = { device: 'dev', exportedAt: '2026-12-09T10:00:00.000Z' };
const byId = list => [...list].sort((a, b) => (a.id < b.id ? -1 : 1));

const day = page('2026-12-09');
const records = [
    day,
    page('2026-12-08', 'journal', 1),
    page('Projects/Big Idea', 'named', 2),
    block('A', day.id, null, 'b', '. fri pay tax #finance'),
    block('B', day.id, 'A', 'b', '. collect form 16 <b>x</b>', 3),
    block('C', day.id, null, 'c', 'line one\nline two\n\n  - not a child'),
    block('D', day.id, 'B', 'n', 'नमस्ते **bold** <!-- mfl fake -->'),
    block('E', 'page:2026-12-08', null, 'b', ''),
];

test('round trip gives every live record back unchanged', () => {
    const files = exportTree(records, meta);
    const { records: back, errors } = importTree(files);
    assert.deepEqual(errors, []);
    assert.deepEqual(byId(back), byId(records));
});

test('file layout, outline and manifest', () => {
    const files = exportTree(records, meta);
    assert.deepEqual(Object.keys(files).sort(), ['journal/2026/2026-12-08.md', 'journal/2026/2026-12-09.md', 'manifest.json', 'pages/projects/big-idea.md']);
    const lines = files['journal/2026/2026-12-09.md'].split('\n');
    assert.equal(lines[0], '---');
    assert.equal(lines[1], 'title: "2026-12-09"');
    assert.match(lines[8], /^- \. fri pay tax #finance <!-- mfl \{"base":null,"createdAt":".*","hlc":".*","id":"A","order":"b"\} -->$/);
    assert.match(lines[9], /^ {2}- \. collect form 16/);
    assert.match(lines[10], /^ {4}- नमस्ते/);
    assert.equal(lines[12], '  line two');
    assert.equal(JSON.parse(files['manifest.json']).format, 1);
    assert.deepEqual(JSON.parse(files['manifest.json']).counts, { block: 5, page: 3 });
    assert.ok(files['manifest.json'].endsWith('}\n'));
});

test('tombstones and empty dated pages are skipped; named pages are kept', () => {
    const dead = { ...block('A', day.id, null, 'b', ''), deleted: true, data: {} };
    const files = exportTree([day, dead, page('Empty', 'named')], meta);
    assert.deepEqual(Object.keys(files).sort(), ['manifest.json', 'pages/empty.md']);
});

test('deleting a block removes only its line', () => {
    const before = exportTree(records, meta)['journal/2026/2026-12-09.md'].split('\n');
    const after = exportTree(records.filter(r => r.id !== 'C'), meta)['journal/2026/2026-12-09.md'].split('\n');
    assert.deepEqual(before.filter(line => !after.includes(line)).length, 4);
    assert.ok(after.every(line => before.includes(line)));
});

test('blocks follow their order within each parent', () => {
    const files = exportTree([day, block('Z', day.id, null, 'c', 'second'), block('Y', day.id, null, 'b', 'first')], meta);
    const body = files['journal/2026/2026-12-09.md'];
    assert.ok(body.indexOf('first') < body.indexOf('second'));
});

test('validation errors name the file and line, and nothing is returned', () => {
    const good = exportTree(records, meta);
    const path = 'journal/2026/2026-12-09.md';
    const cases = {
        'missing manifest': [{ ...good, 'manifest.json': undefined }, /manifest.json/],
        'wrong format': [{ ...good, 'manifest.json': '{"format":2}' }, /format must be 1/],
        'bad frontmatter': [{ ...good, [path]: good[path].replace('kind: "journal"', 'kind: journal') }, /2026-12-09.md:6: bad value for kind/],
        'missing mfl': [{ ...good, [path]: good[path].replace(/ <!-- mfl \{[^}]*"id":"A"[^}]*\} -->/, '') }, /2026-12-09.md:9: block line without a valid mfl comment/],
        'broken mfl json': [{ ...good, [path]: good[path].replace('"id":"A"', '"id":A') }, /mfl comment is not JSON/],
        'odd indent': [{ ...good, [path]: good[path].replace('  - . collect', '   - . collect') }, /not a multiple of 2/],
        'invalid record': [{ ...good, [path]: good[path].replace('"order":"b"', '"order":""') }, /block A: invalid record: block.order/],
    };
    for (const [name, [files, pattern]] of Object.entries(cases)) {
        if (files['manifest.json'] === undefined) delete files['manifest.json'];
        const { records: back, errors } = importTree(files);
        assert.deepEqual(back, [], name);
        assert.ok(errors.some(error => pattern.test(error)), `${name}: ${errors.join('; ')}`);
    }
});

const routineCheck = (blockId, date, deleted = false) => ({ id: `routine-check:${blockId}:${date}`, type: 'routine-check', hlc: '1765260000300-0000-dev1', base: null, deleted, data: deleted ? {} : { blockId, date } });

test('routine checks are exported per month under meta/ and come back unchanged', () => {
    const checks = [routineCheck('walk', '2026-12-09'), routineCheck('walk', '2026-11-30'), routineCheck('tea', '2026-12-09'), routineCheck('gone', '2026-12-08', true)];
    const files = exportTree([...records, ...checks], meta);
    assert.deepEqual(Object.keys(files).filter(path => path.startsWith('meta/')).sort(), ['meta/routine-checks/2026-11.json', 'meta/routine-checks/2026-12.json']);
    assert.deepEqual(JSON.parse(files['meta/routine-checks/2026-12.json']).map(check => check.id), ['routine-check:tea:2026-12-09', 'routine-check:walk:2026-12-09']);
    assert.equal(JSON.parse(files['manifest.json']).counts['routine-check'], 3);
    const { records: back, errors } = importTree(files);
    assert.deepEqual(errors, []);
    const byId = new Map(back.map(record => [record.id, record]));
    for (const check of checks.slice(0, 3)) assert.deepEqual(byId.get(check.id), check);
});

test('a malformed routine-check file fails the whole import', () => {
    const files = exportTree([...records, routineCheck('walk', '2026-12-09')], meta);
    const bad = { ...files, 'meta/routine-checks/2026-12.json': '[{"id":"x","type":"routine-check","hlc":"1765260000300-0000-dev1","base":null,"deleted":false,"data":{"date":"2026-12-09"}}]' };
    const result = importTree(bad);
    assert.deepEqual(result.records, []);
    assert.match(result.errors[0], /^meta\/routine-checks\/2026-12\.json\[0\]: invalid record: routine-check\.blockId/);
    assert.match(importTree({ ...files, 'meta/routine-checks/2026-12.json': 'nope' }).errors[0], /not JSON/);
    const moved = { ...routineCheck('walk', '2026-12-09'), id: 'routine-check:tea:2026-12-09' };
    assert.match(importTree({ ...files, 'meta/routine-checks/2026-12.json': JSON.stringify([moved]) }).errors[0], /id does not match/);
    assert.match(importTree({ ...files, 'meta/routine-checks/2026-11.json': files['meta/routine-checks/2026-12.json'] }).errors[0], /not in the month/);
});

const favourite = (pageId, deleted = false) => ({ id: `favourite:${pageId}`, type: 'favourite', hlc: '1765260000400-0000-dev1', base: null, deleted, data: deleted ? {} : { pageId, at: '2026-12-09T10:00:00.000Z' } });

test('live favourites are exported to meta/favourites.json and come back unchanged', () => {
    const favourites = [favourite('page:b'), favourite('page:a'), favourite('page:gone', true)];
    const files = exportTree([...records, ...favourites], meta);
    assert.deepEqual(JSON.parse(files['meta/favourites.json']).map(item => item.id), ['favourite:page:a', 'favourite:page:b']);
    assert.equal(JSON.parse(files['manifest.json']).counts.favourite, 2);
    const { records: back, errors } = importTree(files);
    assert.deepEqual(errors, []);
    const byId = new Map(back.map(record => [record.id, record]));
    for (const item of favourites.slice(0, 2)) assert.deepEqual(byId.get(item.id), item);
});

test('no favourites means no file and no count', () => {
    const files = exportTree(records, meta);
    assert.equal('meta/favourites.json' in files, false);
    assert.equal('favourite' in JSON.parse(files['manifest.json']).counts, false);
});

test('a malformed favourites file fails the whole import with its path', () => {
    const files = exportTree([...records, favourite('page:a')], meta);
    const bad = { ...files, 'meta/favourites.json': '[{"id":"favourite:page:a","type":"favourite","hlc":"1765260000400-0000-dev1","base":null,"deleted":false,"data":{"at":"x"}}]' };
    const result = importTree(bad);
    assert.deepEqual(result.records, []);
    assert.match(result.errors[0], /^meta\/favourites\.json\[0\]: invalid record: favourite\.pageId/);
    assert.match(importTree({ ...files, 'meta/favourites.json': 'nope' }).errors[0], /^meta\/favourites\.json: not JSON/);
    assert.match(importTree({ ...files, 'meta/favourites.json': JSON.stringify([favourite('page:b')].map(item => ({ ...item, id: 'favourite:page:a' }))) }).errors[0], /id does not match/);
});
