import { journalTitle, orderBetween } from './records.js';
import { toggleTask, holdsOnlySignifier } from './signifiers.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export function pageHeading(date) {
    return { title: journalTitle(date), weekday: WEEKDAYS[date.getDay()] };
}

export function orderAfter(orders, index) {
    return orderBetween(orders[index] ?? null, orders[index + 1] ?? null);
}

export function sortBlocks(blocks) {
    return [...blocks].sort((a, b) => compare(a.data.order, b.data.order) || compare(a.id, b.id));
}

export function focusAfterDelete(keys, key) {
    const index = keys.indexOf(key);
    return keys[index - 1] ?? keys[index + 1] ?? null;
}

export function keyAction(event, text) {
    if (event.isComposing) return null;
    if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'z') return event.shiftKey ? 'redo' : 'undo';
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key === 'Enter') return toggleTask(text) === null ? null : 'toggleTask';
    if (event.ctrlKey || event.metaKey) return null;
    if (event.altKey) {
        if (event.shiftKey) return null;
        return event.key === 'ArrowUp' ? 'moveUp' : event.key === 'ArrowDown' ? 'moveDown' : null;
    }
    if (event.key === 'Tab') return event.shiftKey ? 'outdent' : 'indent';
    if (event.shiftKey) return null;
    if (event.key === 'Enter') {
        if (holdsOnlySignifier(text)) return 'clearSignifier';
        return toggleTask(text) === null ? 'newBlock' : 'newTask';
    }
    if (event.key === 'Backspace' && text === '') return 'deleteBlock';
    return null;
}

export function gutterTime(createdAt) {
    const date = new Date(createdAt);
    if (createdAt === undefined || Number.isNaN(date.getTime())) return '';
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function autosize(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
}

export function restoreCaret(textarea, start, end) {
    if (!textarea || document.activeElement === textarea) return;
    textarea.focus();
    textarea.setSelectionRange(start, end);
}

export function focusEditor(textarea, caret = 'end') {
    textarea.focus();
    const at = caret === 'end' ? textarea.value.length : 0;
    textarea.setSelectionRange(at, at);
    autosize(textarea);
}
