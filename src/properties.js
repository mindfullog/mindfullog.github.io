// A property is a line `key:: value`; `key::` alone has an empty value. A line that does not fit is ordinary text.
const PROPERTY = /^([\p{L}\p{N}_-]+)::(?: (.*))?$/u;

// The property lines of a block's text as { key, value }, and the other lines joined as `rest`.
export function parseProperties(text) {
    const properties = [];
    const rest = [];
    for (const line of text.split('\n')) {
        const match = PROPERTY.exec(line);
        if (match) properties.push({ key: match[1], value: (match[2] ?? '').trim() });
        else rest.push(line);
    }
    return { properties, rest: rest.join('\n') };
}

// Sets the value of the first line with that key, or adds the property as a new last line.
export function setProperty(text, key, value) {
    const line = value === '' ? `${key}::` : `${key}:: ${value}`;
    const lines = text === '' ? [] : text.split('\n');
    const at = lines.findIndex(existing => PROPERTY.exec(existing)?.[1] === key);
    if (at === -1) lines.push(line);
    else lines[at] = line;
    return lines.join('\n');
}
