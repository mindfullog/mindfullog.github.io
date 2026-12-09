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
