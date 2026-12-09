import { test } from 'node:test';
import assert from 'node:assert/strict';
import { merge, conflictId } from '../src/merge.js';

const hlc = n => `${String(1765260000000 + n).padStart(13, '0')}-0000-dev`;
const block = (n, base, text, extra = {}) => ({ id: 'A', type: 'block', hlc: hlc(n), base: base === null ? null : hlc(base), deleted: false, data: { pageId: 'page:p', parentId: null, order: 'b', text, createdAt: 'x' }, ...extra });
const tick = () => hlc(100);

test('same hlc: nothing changes', async () => {
    assert.deepEqual(await merge(block(1, null, 'a'), block(1, null, 'a'), { tick }), { keep: null, conflict: null });
});

test('newer remote wins, older remote loses (sequential edits)', async () => {
    assert.deepEqual((await merge(block(1, null, 'a'), block(2, 1, 'b'), { tick })).keep, block(2, 1, 'b'));
    assert.equal((await merge(block(2, 1, 'b'), block(1, null, 'a'), { tick })).keep, null);
    assert.equal((await merge(block(2, 1, 'b'), block(1, null, 'a'), { tick })).conflict, null);
});

test('concurrent text edits create a deterministic conflict block after the winner', async () => {
    const local = block(2, 1, '. buy milk');
    const remote = block(3, 1, '. buy oat milk');
    const sibling = { ...block(1, null, 'next'), id: 'N', data: { ...block(1, null, '').data, order: 'd', text: 'next' } };
    const { keep, conflict } = await merge(local, remote, { siblings: [sibling, local], tick });
    assert.equal(keep, remote);
    assert.equal(conflict.id, await conflictId('A', hlc(2)));
    assert.match(conflict.id, /^conflict:[0-9A-HJKMNP-TV-Z]{26}$/);
    assert.equal(conflict.data.text, '. buy milk');
    assert.equal(conflict.data.conflictOf, 'A');
    assert.equal(conflict.hlc, hlc(100));
    assert.ok(conflict.data.order > 'b' && conflict.data.order < 'd');
    const again = await merge(local, remote, { siblings: [sibling], tick });
    assert.equal(again.conflict.id, conflict.id);
});

test('concurrent signifier-only change, tombstone or page: plain LWW', async () => {
    assert.equal((await merge(block(2, 1, '. buy'), block(3, 1, 'x buy'), { tick })).conflict, null);
    const dead = { ...block(3, 1, ''), deleted: true, data: {} };
    assert.deepEqual(await merge(block(2, 1, 'a'), dead, { tick }), { keep: dead, conflict: null });
    const page = (n, title) => ({ id: 'page:p', type: 'page', hlc: hlc(n), base: hlc(1), deleted: false, data: { title, kind: 'named', createdAt: 'x' } });
    assert.deepEqual(await merge(page(2, 'a'), page(3, 'b'), { tick }), { keep: page(3, 'b'), conflict: null });
});
