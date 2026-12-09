import { parse, withSignifier } from './signifiers.js';
import { buildTree } from './outline.js';
import { newBlock, editRecord, orderBetween } from './records.js';
import { pad, effectiveDate } from './dates.js';

const TYPED = /^(\* )?[-.x><~o!=] /;

// The month before `month` (YYYY-MM).
export function previousMonth(month) {
    const [year, index] = month.split('-').map(Number);
    return index === 1 ? `${year - 1}-12` : `${year}-${pad(index - 1)}`;
}

// Open tasks (`.`) on the live pages that `accept`, as { block, page }, pages by title and blocks in outline order. A task
// under an open task is left out: it moves with its parent. The block `keep` stays listed whatever its signifier.
export function openFromEarlier(blocks, pages, accept, keep = null) {
    const live = pages.filter(page => !page.deleted && accept(page)).sort((a, b) => (a.data.title < b.data.title ? -1 : 1));
    return live.flatMap(page => {
        const out = [];
        const walk = nodes => {
            for (const node of nodes) {
                if (node.block.id === keep || parse(node.block.data.text).signifier === '.') out.push({ block: node.block, page });
                else walk(node.children);
            }
        };
        walk(buildTree(blocks.filter(block => block.data?.pageId === page.id)));
        return out;
    });
}

// Top-level blocks with no signifier, not even `- `, on journal pages of the 7 days before `today` (YYYY-MM-DD), as { block, page }.
export function untypedRecent(blocks, pages, today, keep = null) {
    const from = new Date(`${today}T12:00:00`);
    from.setDate(from.getDate() - 7);
    const start = `${from.getFullYear()}-${pad(from.getMonth() + 1)}-${pad(from.getDate())}`;
    const accept = page => page.data.kind === 'journal' && page.data.title >= start && page.data.title < today;
    return pages
        .filter(page => !page.deleted && accept(page))
        .sort((a, b) => (a.data.title < b.data.title ? -1 : 1))
        .flatMap(page => buildTree(blocks.filter(block => block.data?.pageId === page.id))
            .map(node => node.block)
            .filter(block => block.id === keep || (block.data.text.trim() !== '' && !TYPED.test(block.data.text)))
            .map(block => ({ block, page })));
}

// The order after the last top-level block of `blocks`. An empty page may still show the unsaved first block a page opens
// with, at orderBetween(null, null): a copy goes after it.
export function endOrder(blocks) {
    const last = buildTree(blocks).at(-1);
    return orderBetween(last ? last.block.data.order : orderBetween(null, null), null);
}

// SPEC §8.5: the block `id` of `outline` (its page's live blocks) becomes `>`, and a `.` copy of it goes to the top level of
// `pageId` at `order`. Open descendant tasks are copied under it, nested among themselves, and become `>` too.
// Returns [before, after] pairs: one undo step.
export function migratePlan(outline, id, { pageId, order }, { tick, now }) {
    const root = findNode(buildTree(outline), id);
    if (!root || parse(root.block.data.text).signifier !== '.') return [];
    const stateAt = now.toISOString();
    const changes = [];
    const copy = (node, parentId, order) => {
        const { text } = node.block.data;
        changes.push([node.block, editRecord(node.block, { text: withSignifier(text, '>'), stateAt }, tick())]);
        const created = newBlock({ pageId, parentId, order, text: withSignifier(text, '.'), createdAt: stateAt }, tick());
        // A relative phrase is read against createdAt, which is now: the copy keeps the date the original resolved to.
        const found = effectiveDate(node.block, now);
        if (found) created.data.dateOverride = found.date;
        else if (node.block.data.dateOverride === false) created.data.dateOverride = false;
        changes.push([null, created]);
        let last = null;
        const walk = nodes => {
            for (const child of nodes) {
                if (parse(child.block.data.text).signifier === '.') {
                    last = orderBetween(last, null);
                    copy(child, created.id, last);
                } else {
                    walk(child.children);
                }
            }
        };
        walk(node.children);
    };
    copy(root, null, order);
    return changes;
}

// One block's signifier rewritten, with `stateAt`: schedule `<`, cancel `~`, or make a task `.`.
export function signifierPlan(record, signifier, { tick, now }) {
    return [[record, editRecord(record, { text: withSignifier(record.data.text, signifier), stateAt: now.toISOString() }, tick())]];
}

// An untyped block kept as a note: an explicit `- ` makes it typed, which takes it off the panel.
export function keepPlan(record, { tick }) {
    const { priority, rest } = parse(record.data.text);
    return [[record, editRecord(record, { text: `${priority ? '* ' : ''}- ${rest}` }, tick())]];
}

function findNode(nodes, id) {
    for (const node of nodes) {
        if (node.block.id === id) return node;
        const found = findNode(node.children, id);
        if (found) return found;
    }
    return null;
}
