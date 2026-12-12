import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTree, visibleOrder, indent, outdent, placeAfter, moveUp, moveDown, descendantIds, subtree, dropAt, moveToPage } from '../src/outline.js';
import { orderBetween } from '../src/records.js';

let tick = 0;
const block = (id, parentId, order, hlc = `${String(1000 + ++tick).padStart(13, '0')}-0000-dev`) => ({ id, hlc, deleted: false, data: { parentId, order } });
const shape = nodes => nodes.map(node => (node.children.length ? [node.block.id, shape(node.children)] : node.block.id));

test('buildTree nests blocks under their parent and sorts siblings by order, ties by id', () => {
    const tree = buildTree([
        block('d', 'a', 'c'),
        block('b', null, 'c'),
        block('a', null, 'b'),
        block('c', 'a', 'b'),
        block('e', 'a', 'c'),
    ]);
    assert.deepEqual(shape(tree), [['a', ['c', 'd', 'e']], 'b']);
});

test('buildTree shows a block whose parent is missing at the root, with its own children kept', () => {
    const tree = buildTree([block('a', null, 'b'), block('x', 'gone', 'c'), block('y', 'x', 'b')]);
    assert.deepEqual(shape(tree), ['a', ['x', ['y']]]);
});

test('buildTree treats a deleted parent as missing and leaves deleted blocks out', () => {
    const dead = { ...block('p', null, 'b'), deleted: true, data: {} };
    const tree = buildTree([dead, block('k', 'p', 'b'), block('a', null, 'c')]);
    assert.deepEqual(shape(tree), ['k', 'a']);
});

test('buildTree breaks a cycle by showing its lowest-HLC block at the root', () => {
    const tree = buildTree([
        block('a', 'c', 'b', '0000000001002-0000-dev'),
        block('b', 'a', 'b', '0000000001001-0000-dev'),
        block('c', 'b', 'b', '0000000001003-0000-dev'),
        block('r', null, 'b', '0000000001004-0000-dev'),
    ]);
    assert.deepEqual(shape(tree), [['b', [['c', ['a']]]], 'r']);
});

test('buildTree compares HLCs by counter and device when the wall time ties, and roots a block that is its own parent', () => {
    const tree = buildTree([
        block('a', 'b', 'b', '0000000001000-0002-dev'),
        block('b', 'a', 'b', '0000000001000-0001-dev'),
        block('s', 's', 'c'),
    ]);
    assert.deepEqual(shape(tree), [['b', ['a']], 's']);
});

test('visibleOrder lists blocks depth-first with their depth', () => {
    const order = visibleOrder([
        block('b', null, 'c'),
        block('a1', 'a', 'b'),
        block('a', null, 'b'),
        block('a1x', 'a1', 'b'),
        block('a2', 'a', 'c'),
    ]);
    assert.deepEqual(order, [
        { id: 'a', depth: 0 },
        { id: 'a1', depth: 1 },
        { id: 'a1x', depth: 2 },
        { id: 'a2', depth: 1 },
        { id: 'b', depth: 0 },
    ]);
});

test('indent makes a block the first child of its previous sibling when that sibling has no children', () => {
    const move = indent([block('a', null, 'b'), block('b', null, 'c')], 'b');
    assert.equal(move.parentId, 'a');
    assert.match(move.order, /^[a-z]*[b-z]$/);
});

test('indent makes a block the last child of its previous sibling, after the existing children', () => {
    const move = indent([block('a', null, 'b'), block('a1', 'a', 'b'), block('a2', 'a', 'd'), block('b', null, 'c')], 'b');
    assert.equal(move.parentId, 'a');
    assert.ok(move.order > 'd');
});

test('indent uses the previous sibling in the repaired tree, not the previous block in the list', () => {
    const move = indent([block('b', null, 'c'), block('a', null, 'b'), block('x', 'a', 'b')], 'b');
    assert.equal(move.parentId, 'a');
    assert.ok(move.order > 'b');
});

test('indent is a no-op for the first sibling and for an unknown block', () => {
    const blocks = [block('a', null, 'b'), block('a1', 'a', 'b'), block('b', null, 'c')];
    assert.equal(indent(blocks, 'a'), null);
    assert.equal(indent(blocks, 'a1'), null);
    assert.equal(indent(blocks, 'nope'), null);
});

test('outdent places a block straight after its parent, between the parent and the parent\'s next sibling', () => {
    const move = outdent([block('a', null, 'b'), block('a1', 'a', 'b'), block('c', null, 'd')], 'a1');
    assert.equal(move.parentId, null);
    assert.ok(move.order > 'b' && move.order < 'd');
});

test('outdent from a deeper level lands under the grandparent, and after the last sibling of the parent', () => {
    const blocks = [block('a', null, 'b'), block('a1', 'a', 'b'), block('a1x', 'a1', 'b'), block('a2', 'a', 'c')];
    const move = outdent(blocks, 'a1x');
    assert.equal(move.parentId, 'a');
    assert.ok(move.order > 'b' && move.order < 'c');
    const last = outdent(blocks, 'a2');
    assert.equal(last.parentId, null);
    assert.ok(last.order > 'b');
});

test('outdent leaves the following siblings under the old parent: only the moved block changes', () => {
    const blocks = [block('a', null, 'b'), block('a1', 'a', 'b'), block('a2', 'a', 'c')];
    const move = outdent(blocks, 'a1');
    const after = blocks.map(b => (b.id === 'a1' ? { ...b, data: { ...b.data, ...move } } : b));
    assert.deepEqual(shape(buildTree(after)), [['a', ['a2']], 'a1']);
});

test('outdent is a no-op at the root and for an unknown block', () => {
    const blocks = [block('a', null, 'b'), block('b', null, 'c')];
    assert.equal(outdent(blocks, 'a'), null);
    assert.equal(outdent(blocks, 'nope'), null);
});

test('outdent does not throw when the parent shares its order key with a sibling', () => {
    const blocks = [block('a', null, 'b'), block('x', null, 'b'), block('a1', 'a', 'b')];
    const move = outdent(blocks, 'a1');
    assert.equal(move.parentId, null);
    assert.ok(move.order > 'b');
});

test('placeAfter a block without children is a sibling directly after it', () => {
    const blocks = [block('a', null, 'b'), block('a1', 'a', 'b'), block('c', null, 'd')];
    const place = placeAfter(blocks, 'a1');
    assert.equal(place.parentId, 'a');
    assert.ok(place.order > 'b');
    const root = placeAfter(blocks, 'c');
    assert.equal(root.parentId, null);
    assert.ok(root.order > 'd');
});

test('placeAfter a block without children sits between it and its next sibling', () => {
    const place = placeAfter([block('a', null, 'b'), block('c', null, 'd')], 'a');
    assert.equal(place.parentId, null);
    assert.ok(place.order > 'b' && place.order < 'd');
});

test('placeAfter a block with children is its new first child', () => {
    const place = placeAfter([block('a', null, 'b'), block('a1', 'a', 'b'), block('a2', 'a', 'c')], 'a');
    assert.equal(place.parentId, 'a');
    assert.ok(place.order < 'b');
});

test('placeAfter an unknown block is null', () => {
    assert.equal(placeAfter([block('a', null, 'b')], 'nope'), null);
});

test('dropAt before a block makes the dragged block its previous sibling, under the same parent', () => {
    const blocks = [block('a', null, 'b'), block('a1', 'a', 'b'), block('a2', 'a', 'd'), block('z', null, 'f')];
    const move = dropAt(blocks, 'z', 'a2', 'before');
    assert.equal(move.parentId, 'a');
    assert.ok(move.order > 'b' && move.order < 'd');
    const first = dropAt(blocks, 'z', 'a', 'before');
    assert.equal(first.parentId, null);
    assert.ok(first.order < 'b');
});

test('dropAt after a block makes the dragged block its next sibling, after its subtree', () => {
    const blocks = [block('a', null, 'b'), block('a1', 'a', 'b'), block('c', null, 'd'), block('z', null, 'f')];
    const between = dropAt(blocks, 'z', 'a', 'after');
    assert.equal(between.parentId, null);
    assert.ok(between.order > 'b' && between.order < 'd');
    const last = dropAt(blocks, 'c', 'z', 'after');
    assert.equal(last.parentId, null);
    assert.ok(last.order > 'f');
    const deep = dropAt(blocks, 'z', 'a1', 'after');
    assert.equal(deep.parentId, 'a');
    assert.ok(deep.order > 'b');
});

test('dropAt next to its own neighbour ignores the dragged block when picking the order key', () => {
    const blocks = [block('a', null, 'b'), block('b', null, 'd'), block('c', null, 'f')];
    const after = dropAt(blocks, 'c', 'a', 'after');
    assert.ok(after.order > 'b' && after.order < 'd');
    const before = dropAt(blocks, 'a', 'c', 'before');
    assert.ok(before.order > 'd' && before.order < 'f');
});

test('dropAt as a child makes the dragged block the first child of the target', () => {
    const blocks = [block('a', null, 'b'), block('a1', 'a', 'd'), block('b', null, 'f'), block('z', null, 'h')];
    const first = dropAt(blocks, 'z', 'a', 'child');
    assert.equal(first.parentId, 'a');
    assert.ok(first.order < 'd');
    const only = dropAt(blocks, 'z', 'b', 'child');
    assert.equal(only.parentId, 'b');
    assert.equal(typeof only.order, 'string');
    const already = dropAt(blocks, 'a1', 'a', 'child');
    assert.equal(already.parentId, 'a');
});

test('dropAt rejects a drop onto itself, into its own subtree, and for unknown blocks', () => {
    const blocks = [block('a', null, 'b'), block('a1', 'a', 'b'), block('a11', 'a1', 'b'), block('z', null, 'd')];
    for (const position of ['before', 'after', 'child']) {
        assert.equal(dropAt(blocks, 'a', 'a', position), null);
        assert.equal(dropAt(blocks, 'a', 'a1', position), null);
        assert.equal(dropAt(blocks, 'a', 'a11', position), null);
        assert.equal(dropAt(blocks, 'nope', 'z', position), null);
        assert.equal(dropAt(blocks, 'z', 'nope', position), null);
    }
    assert.notEqual(dropAt(blocks, 'a11', 'a', 'child'), null);
});

test('buildTree does not write repairs back into the input', () => {
    const input = [block('x', 'gone', 'b')];
    buildTree(input);
    assert.equal(input[0].data.parentId, 'gone');
});

test('moveUp puts a block before its previous sibling, in the same parent', () => {
    const blocks = [block('a', null, 'b'), block('b', null, 'c'), block('c', null, 'd')];
    assert.deepEqual(moveUp(blocks, 'c'), { parentId: null, order: orderBetween('b', 'c') });
    assert.deepEqual(moveUp(blocks, 'b'), { parentId: null, order: orderBetween(null, 'b') });
});

test('moveUp inside a parent stays among its siblings and never jumps to another parent', () => {
    const blocks = [block('p', null, 'b'), block('x', 'p', 'b'), block('y', 'p', 'c'), block('q', null, 'c')];
    assert.deepEqual(moveUp(blocks, 'y'), { parentId: 'p', order: orderBetween(null, 'b') });
    assert.equal(moveUp(blocks, 'x'), null);
    assert.equal(moveUp(blocks, 'q').parentId, null);
});

test('moveUp is a no-op for the first sibling and for an unknown block', () => {
    const blocks = [block('a', null, 'b'), block('b', null, 'c')];
    assert.equal(moveUp(blocks, 'a'), null);
    assert.equal(moveUp(blocks, 'nope'), null);
});

test('moveUp does not throw when siblings share an order key, and still lands before the previous sibling', () => {
    const blocks = [block('a', null, 'b'), block('b', null, 'c'), block('c', null, 'c')];
    const to = moveUp(blocks, 'c');
    assert.ok(to.order > 'b' && to.order < 'c');
});

test('moveDown puts a block after its next sibling, in the same parent', () => {
    const blocks = [block('a', null, 'b'), block('b', null, 'c'), block('c', null, 'd')];
    assert.deepEqual(moveDown(blocks, 'a'), { parentId: null, order: orderBetween('c', 'd') });
    assert.deepEqual(moveDown(blocks, 'b'), { parentId: null, order: orderBetween('d', null) });
});

test('moveDown inside a parent stays among its siblings and never jumps to another parent', () => {
    const blocks = [block('p', null, 'b'), block('x', 'p', 'b'), block('y', 'p', 'c'), block('q', null, 'c')];
    assert.deepEqual(moveDown(blocks, 'x'), { parentId: 'p', order: orderBetween('c', null) });
    assert.equal(moveDown(blocks, 'y'), null);
    assert.equal(moveDown(blocks, 'p').parentId, null);
});

test('moveDown is a no-op for the last sibling and for an unknown block', () => {
    const blocks = [block('a', null, 'b'), block('b', null, 'c')];
    assert.equal(moveDown(blocks, 'b'), null);
    assert.equal(moveDown(blocks, 'nope'), null);
});

test('moveDown does not throw when siblings share an order key, and still lands after the next sibling', () => {
    const blocks = [block('a', null, 'b'), block('b', null, 'b'), block('c', null, 'c')];
    const to = moveDown(blocks, 'a');
    assert.ok(to.order > 'b' && to.order < 'c');
});

test('moving a block with children changes only its own order, so the subtree comes along', () => {
    const blocks = [block('a', null, 'b'), block('k', 'a', 'b'), block('b', null, 'c')];
    const to = moveDown(blocks, 'a');
    const moved = blocks.map(item => (item.id === 'a' ? { ...item, data: { ...item.data, ...to } } : item));
    assert.deepEqual(shape(buildTree(moved)), ['b', ['a', ['k']]]);
});

test('descendantIds lists every descendant at all depths, and not the block itself or its siblings', () => {
    const blocks = [
        block('a', null, 'b'),
        block('a1', 'a', 'b'),
        block('a1x', 'a1', 'b'),
        block('a1x1', 'a1x', 'b'),
        block('a2', 'a', 'c'),
        block('b', null, 'c'),
        block('b1', 'b', 'b'),
    ];
    assert.deepEqual(descendantIds(blocks, 'a').sort(), ['a1', 'a1x', 'a1x1', 'a2']);
    assert.deepEqual(descendantIds(blocks, 'a1'), ['a1x', 'a1x1']);
    assert.deepEqual(descendantIds(blocks, 'b'), ['b1']);
});

test('subtree lists every live descendant with its depth below the block, in outline order', () => {
    const blocks = [
        block('a', null, 'b'),
        block('a2', 'a', 'c'),
        block('a1', 'a', 'b'),
        block('a1x', 'a1', 'b'),
        block('a1x1', 'a1x', 'b'),
        block('b', null, 'c'),
        block('b1', 'b', 'b'),
    ];
    assert.deepEqual(subtree(blocks, 'a').map(({ block: item, depth }) => [item.id, depth]), [['a1', 0], ['a1x', 1], ['a1x1', 2], ['a2', 0]]);
    assert.deepEqual(subtree(blocks, 'b').map(({ block: item }) => item.id), ['b1']);
});

test('subtree skips deleted blocks, and is empty for a leaf and for an unknown block', () => {
    const dead = { ...block('a2', 'a', 'c'), deleted: true, data: {} };
    const blocks = [block('a', null, 'b'), block('a1', 'a', 'b'), dead];
    assert.deepEqual(subtree(blocks, 'a').map(({ block: item }) => item.id), ['a1']);
    assert.deepEqual(subtree(blocks, 'a1'), []);
    assert.deepEqual(subtree(blocks, 'zz'), []);
});

test('descendantIds is empty for a leaf and for an unknown block', () => {
    const blocks = [block('a', null, 'b'), block('a1', 'a', 'b')];
    assert.deepEqual(descendantIds(blocks, 'a1'), []);
    assert.deepEqual(descendantIds(blocks, 'nope'), []);
});

test('descendantIds follows the repaired tree: a child of a missing parent is not under anything', () => {
    const blocks = [block('a', null, 'b'), block('x', 'gone', 'b'), block('y', 'x', 'b')];
    assert.deepEqual(descendantIds(blocks, 'a'), []);
    assert.deepEqual(descendantIds(blocks, 'x'), ['y']);
});

test('moveToPage puts the block at the end of the target page at its root, and keeps its children under it', () => {
    const source = [block('a', null, 'b'), block('a1', 'a', 'b'), block('a1x', 'a1', 'b'), block('a2', 'a', 'c'), block('z', null, 'c')];
    const target = [block('t1', null, 'b'), block('t1k', 't1', 'z'), block('t2', null, 'c')];
    const plan = moveToPage(source, 'a1', target, 'page:reading/novels');
    assert.deepEqual(plan.map(({ id, pageId }) => [id, pageId]), [['a1', 'page:reading/novels'], ['a1x', 'page:reading/novels']]);
    assert.equal(plan[0].parentId, null);
    assert.ok(plan[0].order > 'c', 'after the last top-level block, not just the last block');
    assert.deepEqual(Object.keys(plan[1]), ['id', 'pageId']);
});

test('moveToPage onto an empty page gives the block a first order key', () => {
    const [moved] = moveToPage([block('a', 'gone', 'b')], 'a', [], 'page:x');
    assert.deepEqual(moved, { id: 'a', pageId: 'page:x', parentId: null, order: orderBetween(null, null) });
});

test('moveToPage returns null for a block that is not on the page', () => {
    assert.equal(moveToPage([block('a', null, 'b')], 'nope', [], 'page:x'), null);
});
