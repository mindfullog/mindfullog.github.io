const START_DISTANCE = 4;
const CHILD_OFFSET = 32;

// Which of the three drop zones a pointer is in, as in Logseq: well to the right of the text start is "child",
// otherwise the upper half of the row is "before" and the lower half "after".
export function dropZone({ top, height, textLeft }, x, y) {
    if (x >= textLeft + CHILD_OFFSET) return 'child';
    return y < top + height / 2 ? 'before' : 'after';
}

const rowOf = (x, y) => document.elementFromPoint(x, y)?.closest('[data-key]') ?? null;
const depthOf = row => Number(row.dataset.depth);

// "After" a row that has children is the spot right above its first child.
function landing(row, position) {
    const next = row.nextElementSibling;
    if (position === 'after' && next && depthOf(next) > depthOf(row)) return { row: next, position: 'before' };
    return { row, position };
}

// Every page on screen attaches its own drag, but a drag runs in one page at a time, so they share one indicator.
let indicator;

function sharedIndicator() {
    if (!indicator) {
        indicator = document.createElement('div');
        indicator.className = 'drop-indicator';
        indicator.dataset.testid = 'drop-indicator';
        indicator.hidden = true;
        document.body.append(indicator);
    }
    return indicator;
}

// Pointer events, not HTML5 drag and drop, which iOS does not support. Dragging starts from a [data-drag-handle]
// inside a row marked data-key, and stays inert until the pointer has moved a few pixels.
// resolve(from, to, position) says whether a drop is allowed, onDrop(from, to, position) performs it.
export function attachDrag(root, resolve, onDrop) {
    let session = null;
    const indicator = sharedIndicator();

    function sourceRows(row) {
        const rows = [row];
        for (let next = row.nextElementSibling; next && depthOf(next) > depthOf(row); next = next.nextElementSibling) rows.push(next);
        return rows;
    }

    function hover(x, y) {
        session.drop = null;
        indicator.hidden = true;
        const hit = rowOf(x, y);
        if (!hit || !root.contains(hit)) return;
        const textLeft = hit.querySelector('.block-text').getBoundingClientRect().left;
        const { top, height, left, right } = hit.getBoundingClientRect();
        const target = landing(hit, dropZone({ top, height, textLeft }, x, y));
        if (!resolve(session.row.dataset.key, target.row.dataset.key, target.position)) return;
        const rect = target.row.getBoundingClientRect();
        const lineLeft = target.position === 'child' ? textLeft : target.row.querySelector('.outline-lead').getBoundingClientRect().left;
        indicator.style.left = `${lineLeft}px`;
        indicator.style.width = `${Math.max(right - lineLeft, 0)}px`;
        indicator.style.top = `${(target.position === 'before' ? rect.top : rect.bottom) - 1}px`;
        indicator.dataset.position = target.position;
        indicator.hidden = false;
        session.drop = { to: target.row.dataset.key, position: target.position };
    }

    function end(drop) {
        const { row, sources } = session;
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onUp);
        document.removeEventListener('pointercancel', onCancel);
        document.removeEventListener('keydown', onKey);
        document.body.classList.remove('is-dragging');
        sources?.forEach(source => source.classList.remove('drag-source'));
        indicator.hidden = true;
        const from = row.dataset.key;
        session = null;
        if (drop) onDrop(from, drop.to, drop.position);
    }

    function onMove(event) {
        if (event.pointerId !== session.id) return;
        if (!session.sources) {
            if (Math.hypot(event.clientX - session.x, event.clientY - session.y) < START_DISTANCE) return;
            session.sources = sourceRows(session.row);
            session.sources.forEach(source => source.classList.add('drag-source'));
            document.body.classList.add('is-dragging');
        }
        event.preventDefault();
        hover(event.clientX, event.clientY);
    }

    function onUp(event) {
        if (event.pointerId === session.id) end(session.drop);
    }

    function onCancel(event) {
        if (event.pointerId === session.id) end(null);
    }

    function onKey(event) {
        if (event.key === 'Escape') end(null);
    }

    root.addEventListener('pointerdown', event => {
        const handle = event.target.closest('[data-drag-handle]');
        if (!handle || session || event.button > 0 || !event.isPrimary) return;
        const row = handle.closest('[data-key]');
        session = { id: event.pointerId, row, x: event.clientX, y: event.clientY, sources: null, drop: null };
        handle.setPointerCapture(event.pointerId);
        document.addEventListener('pointermove', onMove);
        document.addEventListener('pointerup', onUp);
        document.addEventListener('pointercancel', onCancel);
        document.addEventListener('keydown', onKey);
    });
}
