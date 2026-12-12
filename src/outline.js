import { orderBetween } from './records.js';
import { compare } from './hlc.js';

export function effectiveParents(live) {
    const parentOf = new Map();
    for (const block of live.values()) {
        parentOf.set(block.id, live.has(block.data.parentId) ? block.data.parentId : null);
    }
    const settled = new Set();
    for (const start of parentOf.keys()) {
        const walk = [];
        let id = start;
        while (id !== null && !settled.has(id) && !walk.includes(id)) {
            walk.push(id);
            id = parentOf.get(id);
        }
        if (id !== null && walk.includes(id)) {
            const cycle = walk.slice(walk.indexOf(id));
            const lowest = cycle.reduce((a, b) => (compare(live.get(a).hlc, live.get(b).hlc) <= 0 ? a : b));
            parentOf.set(lowest, null);
        }
        walk.forEach(member => settled.add(member));
    }
    return parentOf;
}

export function buildTree(blocks) {
    const live = new Map(blocks.filter(block => !block.deleted).map(block => [block.id, block]));
    const parentOf = effectiveParents(live);
    const nodes = new Map([...live].map(([id, block]) => [id, { block, children: [] }]));
    const roots = [];
    for (const [id, node] of nodes) {
        const parent = nodes.get(parentOf.get(id));
        (parent ? parent.children : roots).push(node);
    }
    const sort = list => {
        list.sort((a, b) => compare(a.block.data.order, b.block.data.order) || compare(a.block.id, b.block.id));
        list.forEach(node => sort(node.children));
        return list;
    };
    return sort(roots);
}

function locate(roots, id, parent = null) {
    const index = roots.findIndex(node => node.block.id === id);
    if (index >= 0) return { parent, siblings: roots, index };
    for (const node of roots) {
        const found = locate(node.children, id, node);
        if (found) return found;
    }
    return null;
}

const orderOf = node => node.block.data.order;

export function indent(blocks, id) {
    const found = locate(buildTree(blocks), id);
    if (!found || found.index === 0) return null;
    const previous = found.siblings[found.index - 1];
    const last = previous.children[previous.children.length - 1];
    return { parentId: previous.block.id, order: orderBetween(last ? orderOf(last) : null, null) };
}

// Siblings that share an order key with the anchor are skipped, so the new key is always strictly greater.
function orderAfterNode(siblings, index) {
    const anchor = orderOf(siblings[index]);
    const next = siblings.slice(index + 1).find(node => orderOf(node) > anchor);
    return orderBetween(anchor, next ? orderOf(next) : null);
}

export function outdent(blocks, id) {
    const roots = buildTree(blocks);
    const found = locate(roots, id);
    if (!found || !found.parent) return null;
    const { parent, siblings, index } = locate(roots, found.parent.block.id);
    return { parentId: parent ? parent.block.id : null, order: orderAfterNode(siblings, index) };
}

// Neighbours that share an order key with the one jumped over are skipped, so the new key is strictly beside it.
export function moveUp(blocks, id) {
    const found = locate(buildTree(blocks), id);
    if (!found || found.index === 0) return null;
    const { siblings, index } = found;
    const jumped = orderOf(siblings[index - 1]);
    const before = siblings.slice(0, index - 1).reverse().find(node => orderOf(node) < jumped);
    return { parentId: found.parent ? found.parent.block.id : null, order: orderBetween(before ? orderOf(before) : null, jumped) };
}

export function moveDown(blocks, id) {
    const found = locate(buildTree(blocks), id);
    if (!found || found.index === found.siblings.length - 1) return null;
    return { parentId: found.parent ? found.parent.block.id : null, order: orderAfterNode(found.siblings, found.index + 1) };
}

export function placeAfter(blocks, id) {
    const found = locate(buildTree(blocks), id);
    if (!found) return null;
    const node = found.siblings[found.index];
    if (node.children.length > 0) return { parentId: id, order: orderBetween(null, orderOf(node.children[0])) };
    return { parentId: found.parent ? found.parent.block.id : null, order: orderAfterNode(found.siblings, found.index) };
}

export function visibleOrder(blocks) {
    const out = [];
    const walk = (nodes, depth) => {
        for (const node of nodes) {
            out.push({ id: node.block.id, depth });
            walk(node.children, depth + 1);
        }
    };
    walk(buildTree(blocks), 0);
    return out;
}

// Where a dragged block lands when dropped on `targetId`: 'before' or 'after' it as a sibling, or as its first child.
// The dragged block is left out of the sibling lists, so dropping next to its own neighbour still gets a valid key.
// A drop onto the block itself or into its own subtree is rejected with null.
export function dropAt(blocks, id, targetId, position) {
    const roots = buildTree(blocks);
    const dragged = locate(roots, id);
    const target = locate(roots, targetId);
    if (!dragged || !target) return null;
    for (let node = target; node; node = node.parent && locate(roots, node.parent.block.id)) {
        if (node.siblings[node.index].block.id === id) return null;
    }
    const others = nodes => nodes.filter(node => node.block.id !== id);
    if (position === 'child') {
        const first = others(target.siblings[target.index].children)[0];
        return { parentId: targetId, order: orderBetween(null, first ? orderOf(first) : null) };
    }
    const siblings = others(target.siblings);
    const index = siblings.findIndex(node => node.block.id === targetId);
    const parentId = target.parent ? target.parent.block.id : null;
    if (position === 'before') {
        const anchor = orderOf(siblings[index]);
        const previous = siblings.slice(0, index).reverse().find(node => orderOf(node) < anchor);
        return { parentId, order: orderBetween(previous ? orderOf(previous) : null, anchor) };
    }
    return { parentId, order: orderAfterNode(siblings, index) };
}

export function descendantIds(blocks, id) {
    const found = locate(buildTree(blocks), id);
    if (!found) return [];
    const out = [];
    const walk = nodes => {
        for (const node of nodes) {
            out.push(node.block.id);
            walk(node.children);
        }
    };
    walk(found.siblings[found.index].children);
    return out;
}

// Every live descendant of a block in outline order, as { block, depth }, depth 0 being its direct children.
export function subtree(blocks, id) {
    return subtreeIn(buildTree(blocks), id);
}

// subtree in a tree buildTree has made, for many lookups in one page.
export function subtreeIn(roots, id) {
    const found = locate(roots, id);
    if (!found) return [];
    const out = [];
    const walk = (nodes, depth) => {
        for (const node of nodes) {
            out.push({ block: node.block, depth });
            walk(node.children, depth + 1);
        }
    };
    walk(found.siblings[found.index].children, 0);
    return out;
}

// What moving a block and its subtree to the end of another page changes. The block goes to the top level of the target
// page after its last top-level block; its descendants only change page, so they stay under it. null if it is not on the page.
export function moveToPage(blocks, id, targetBlocks, targetPageId) {
    if (!locate(buildTree(blocks), id)) return null;
    const last = buildTree(targetBlocks).at(-1);
    const order = orderBetween(last ? orderOf(last) : null, null);
    return [
        { id, pageId: targetPageId, parentId: null, order },
        ...descendantIds(blocks, id).map(child => ({ id: child, pageId: targetPageId })),
    ];
}
