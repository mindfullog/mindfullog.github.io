import { journalTitle, orderBetween } from './records.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function pageHeading(date) {
    return { title: journalTitle(date), weekday: WEEKDAYS[date.getDay()] };
}

export function orderAfter(orders, index) {
    return orderBetween(orders[index] ?? null, orders[index + 1] ?? null);
}

export function sortBlocks(blocks) {
    return [...blocks].sort((a, b) => (a.data.order < b.data.order ? -1 : a.data.order > b.data.order ? 1 : a.id < b.id ? -1 : 1));
}

export function focusAfterDelete(keys, key) {
    const index = keys.indexOf(key);
    return keys[index - 1] ?? keys[index + 1] ?? null;
}

export function keyAction(event, text) {
    if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return null;
    if (event.key === 'Enter') return 'newBlock';
    if (event.key === 'Backspace' && text === '') return 'deleteBlock';
    return null;
}

export function autosize(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
}

export function focusEditor(textarea, caret = 'end') {
    textarea.focus();
    const at = caret === 'end' ? textarea.value.length : 0;
    textarea.setSelectionRange(at, at);
    autosize(textarea);
}
