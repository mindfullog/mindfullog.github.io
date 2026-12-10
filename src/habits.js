import { parse } from './signifiers.js';
import { parseProperties } from './properties.js';
import { visibleOrder } from './outline.js';
import { pageId } from './records.js';

const VALUE = /^\d+(?:\.\d+)?(?:x\d+(?:\.\d+)?)*$/;
export const HABIT_TEMPLATE = 'type:: boolean\nparams::\ngoal::';
const HABIT_PAGE = /^habits\/(.+)$/i;

// A habit entry `= <habit> [value]`, as { habit, values, value }: `values` are the numbers of `value` split by `x`, none for a
// boolean entry, and null when `value` is not numbers. Any other block gives null.
export function parseEntry(text) {
    const { signifier, rest } = parse(text);
    if (signifier !== '=') return null;
    const match = /^(\S+)(?:[ \t]+(.*?))?[ \t]*$/.exec(rest.split('\n')[0]);
    if (!match) return null;
    const value = match[2] ?? '';
    return { habit: match[1], values: value === '' ? [] : VALUE.test(value) ? value.split('x').map(Number) : null, value };
}

// The definition in the properties of a habit page's first block: { type, params: [{ name, unit }], goal, chart }.
export function parseHabit(text) {
    const properties = Object.fromEntries(parseProperties(text).properties.reverse().map(({ key, value }) => [key, value]));
    const goal = Number(properties.goal);
    return {
        type: properties.type === 'quantified' ? 'quantified' : 'boolean',
        params: (properties.params ?? '').split(',').map(param => param.trim()).filter(Boolean).map(param => {
            const [name, ...unit] = param.split(/\s+/);
            return { name, unit: unit.join(' ') };
        }),
        goal: properties.goal && Number.isFinite(goal) ? goal : null,
        chart: properties.chart || null,
    };
}

// Every live page `habits/<name>` as a Map from its page id to { name, ...definition }.
export function habitDefinitions(blocks, pages) {
    const definitions = new Map();
    for (const page of pages) {
        const name = !page.deleted && HABIT_PAGE.exec(page.data.title)?.[1];
        if (!name) continue;
        const own = blocks.filter(block => !block.deleted && block.data.pageId === page.id);
        const first = own.find(block => block.id === visibleOrder(own)[0]?.id);
        definitions.set(page.id, { name, ...parseHabit(first?.data.text ?? '') });
    }
    return definitions;
}

// The chips of today's header: boolean habits (from `habitDefinitions`) that none of today's block texts has an entry for, by name.
export function habitChips(definitions, texts) {
    const entered = new Set(texts.map(text => parseEntry(text)).filter(Boolean).map(({ habit }) => pageId(`habits/${habit}`)));
    return [...(definitions ?? [])]
        .filter(([id, { type }]) => type === 'boolean' && !entered.has(id))
        .map(([id, { name }]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name));
}

// Values as they are shown: each with the unit of its param, joined by ×.
export function formatValues(values, params) {
    return values.map((value, index) => (params[index]?.unit ? `${value} ${params[index].unit}` : `${value}`)).join(' × ');
}
