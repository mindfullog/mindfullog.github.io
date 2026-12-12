import { validate } from './records.js';
import { buildTree } from './outline.js';
import { compare } from './hlc.js';

// SPEC §9.1: the export is a tree of files, one readable outline per page; every block line carries the rest of its
// record in an `mfl` comment, so importTree(exportTree(records)) gives the live records back unchanged.

export const FORMAT = 1;

const MFL = /^( *)- (.*) <!-- mfl (\{.*\}) -->$/;
const FRONTMATTER_KEYS = ['title', 'id', 'hlc', 'base', 'kind', 'createdAt'];
// Block fields that the outline itself carries, so they stay out of the comment.
const STRUCTURAL = ['pageId', 'parentId', 'text'];

export function sortedJson(value, indent) {
    const sort = v => (v && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(Object.keys(v).sort().map(key => [key, sort(v[key])]))
        : Array.isArray(v) ? v.map(sort) : v);
    return JSON.stringify(sort(value), null, indent);
}

function slug(text) {
    return text.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'untitled';
}

function basePath(page) {
    const { kind, title } = page.data;
    if (kind === 'journal') return `journal/${title.slice(0, 4)}/${title}`;
    if (kind === 'month') return `months/${title}`;
    if (kind === 'future') return `future/${title}`;
    return `pages/${title.split('/').map(slug).join('/')}`;
}

function envelope(block) {
    const rest = Object.fromEntries(Object.entries(block.data).filter(([key]) => !STRUCTURAL.includes(key)));
    return sortedJson({ ...rest, base: block.base, hlc: block.hlc, id: block.id });
}

function pageFile(page, roots) {
    const lines = ['---'];
    const fields = { title: page.data.title, id: page.id, hlc: page.hlc, base: page.base, kind: page.data.kind, createdAt: page.data.createdAt };
    for (const key of FRONTMATTER_KEYS) lines.push(`${key}: ${JSON.stringify(fields[key])}`);
    lines.push('---');
    const walk = (nodes, depth) => nodes.forEach(({ block, children }) => {
        const pad = '  '.repeat(depth);
        const [first, ...more] = block.data.text.split('\n');
        lines.push(`${pad}- ${first} <!-- mfl ${envelope(block)} -->`);
        more.forEach(line => lines.push(`${pad}  ${line}`));
        walk(children, depth + 1);
    });
    walk(roots, 0);
    return lines.join('\n') + '\n';
}

// records: every record of the node. Returns { path: text }.
export function exportTree(records, { device, exportedAt }) {
    const pages = records.filter(record => record.type === 'page' && !record.deleted).sort((a, b) => compare(a.id, b.id));
    const byPage = new Map(pages.map(page => [page.id, []]));
    for (const record of records) {
        if (record.type === 'block' && !record.deleted) byPage.get(record.data.pageId)?.push(record);
    }
    const files = {};
    const counts = { block: 0, page: 0 };
    for (const page of pages) {
        const blocks = byPage.get(page.id);
        if (blocks.length === 0 && page.data.kind !== 'named') continue;
        let path = `${basePath(page)}.md`;
        for (let n = 2; path in files; n++) path = `${basePath(page)}-${n}.md`;
        files[path] = pageFile(page, buildTree(blocks));
        counts.page += 1;
        counts.block += blocks.length;
    }
    const checks = records.filter(record => record.type === 'routine-check' && !record.deleted).sort((a, b) => compare(a.id, b.id));
    const byMonth = new Map();
    for (const check of checks) {
        const path = `meta/routine-checks/${check.data.date.slice(0, 7)}.json`;
        if (!byMonth.has(path)) byMonth.set(path, []);
        byMonth.get(path).push(check);
    }
    for (const [path, list] of byMonth) files[path] = sortedJson(list.map(({ id, type, hlc, base, deleted, data }) => ({ id, type, hlc, base, deleted, data })), 2) + '\n';
    if (checks.length) counts['routine-check'] = checks.length;
    const favourites = records.filter(record => record.type === 'favourite' && !record.deleted).sort((a, b) => compare(a.id, b.id));
    if (favourites.length) {
        files['meta/favourites.json'] = sortedJson(favourites.map(({ id, type, hlc, base, deleted, data }) => ({ id, type, hlc, base, deleted, data })), 2) + '\n';
        counts.favourite = favourites.length;
    }
    files['manifest.json'] = sortedJson({ format: FORMAT, exportedAt, device, counts }, 2) + '\n';
    return files;
}

function parseFrontmatter(lines, fail) {
    if (lines[0] !== '---') return fail(1, 'missing frontmatter');
    const end = lines.indexOf('---', 1);
    if (end < 0) return fail(1, 'unterminated frontmatter');
    const fields = {};
    for (let i = 1; i < end; i++) {
        const m = /^(\w+): (.*)$/.exec(lines[i]);
        if (!m) return fail(i + 1, 'bad frontmatter line');
        try {
            fields[m[1]] = JSON.parse(m[2]);
        } catch {
            return fail(i + 1, `bad value for ${m[1]}`);
        }
    }
    return { fields, end };
}

function parsePage(path, text, errors) {
    const fail = (line, message) => {
        errors.push(`${path}:${line}: ${message}`);
        return null;
    };
    const lines = text.replace(/\n$/, '').split('\n');
    const head = parseFrontmatter(lines, fail);
    if (!head) return null;
    const { fields, end } = head;
    const page = { id: fields.id, type: 'page', hlc: fields.hlc, base: fields.base ?? null, deleted: false, data: { title: fields.title, kind: fields.kind, createdAt: fields.createdAt } };
    try {
        validate(page);
    } catch (error) {
        return fail(1, error.message);
    }
    const records = [page];
    const stack = []; // stack[depth] = block at that depth
    let last = null;
    for (let i = end + 1; i < lines.length; i++) {
        const line = lines[i];
        const m = MFL.exec(line);
        if (!m) {
            const pad = last && '  '.repeat(stack.indexOf(last) + 1);
            if (last && (line.startsWith(pad) || line === pad.trimEnd())) {
                last.data.text += '\n' + line.slice(pad.length);
                continue;
            }
            return fail(i + 1, line.trimStart().startsWith('- ') ? 'block line without a valid mfl comment' : 'unexpected line');
        }
        if (m[1].length % 2 !== 0) return fail(i + 1, 'indentation is not a multiple of 2');
        const depth = m[1].length / 2;
        if (depth > stack.length) return fail(i + 1, 'indented more than one level');
        let meta;
        try {
            meta = JSON.parse(m[3]);
        } catch {
            return fail(i + 1, 'mfl comment is not JSON');
        }
        if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return fail(i + 1, 'mfl comment is not an object');
        const { id, hlc, base = null, ...rest } = meta;
        stack.length = depth;
        const block = { id, type: 'block', hlc, base, deleted: false, data: { ...rest, pageId: page.id, parentId: depth > 0 ? stack[depth - 1].id : null, text: m[2] } };
        stack.push(block);
        last = block;
        records.push(block);
    }
    for (const record of records.slice(1)) {
        try {
            validate(record);
        } catch (error) {
            return fail(end + 2, `block ${record.id ?? '?'}: ${error.message}`);
        }
    }
    return records;
}

function parseChecks(path, text, errors) {
    let list;
    try {
        list = JSON.parse(text);
    } catch {
        errors.push(`${path}: not JSON`);
        return [];
    }
    if (!Array.isArray(list)) {
        errors.push(`${path}: not a list`);
        return [];
    }
    const checks = [];
    for (const [index, item] of list.entries()) {
        try {
            if (item?.type !== 'routine-check' || item.deleted !== false) throw new Error('not a live routine check');
            const { id, type, hlc, base, deleted, data } = validate(item);
            if (id !== `routine-check:${data.blockId}:${data.date}`) throw new Error('id does not match blockId and date');
            if (!path.endsWith(`/${data.date.slice(0, 7)}.json`)) throw new Error('date is not in the month of the file');
            checks.push({ id, type, hlc, base, deleted, data });
        } catch (error) {
            errors.push(`${path}[${index}]: ${error.message}`);
        }
    }
    return checks;
}

function parseFavourites(path, text, errors) {
    let list;
    try {
        list = JSON.parse(text);
    } catch {
        errors.push(`${path}: not JSON`);
        return [];
    }
    if (!Array.isArray(list)) {
        errors.push(`${path}: not a list`);
        return [];
    }
    const favourites = [];
    for (const [index, item] of list.entries()) {
        try {
            if (item?.type !== 'favourite' || item.deleted !== false) throw new Error('not a live favourite');
            const { id, type, hlc, base, deleted, data } = validate(item);
            if (id !== `favourite:${data.pageId}`) throw new Error('id does not match pageId');
            favourites.push({ id, type, hlc, base, deleted, data });
        } catch (error) {
            errors.push(`${path}[${index}]: ${error.message}`);
        }
    }
    return favourites;
}

// files: { path: text }. Returns { records, errors }; when errors is not empty, records must not be written.
export function importTree(files) {
    const errors = [];
    let manifest = null;
    if (!('manifest.json' in files)) {
        errors.push('manifest.json: missing');
    } else {
        try {
            manifest = JSON.parse(files['manifest.json']);
        } catch {
            errors.push('manifest.json: not JSON');
        }
        if (manifest && manifest.format !== FORMAT) errors.push(`manifest.json: format must be ${FORMAT}`);
    }
    const records = [];
    const seen = new Set();
    for (const path of Object.keys(files).sort()) {
        if (!path.endsWith('.md')) continue;
        for (const record of parsePage(path, files[path], errors) ?? []) {
            if (seen.has(record.id)) errors.push(`${path}: duplicate id ${record.id}`);
            seen.add(record.id);
            records.push(record);
        }
    }
    for (const path of Object.keys(files).sort()) {
        if (!/^meta\/routine-checks\/\d{4}-\d{2}\.json$/.test(path)) continue;
        for (const record of parseChecks(path, files[path], errors)) {
            if (seen.has(record.id)) errors.push(`${path}: duplicate id ${record.id}`);
            seen.add(record.id);
            records.push(record);
        }
    }
    if ('meta/favourites.json' in files) {
        for (const record of parseFavourites('meta/favourites.json', files['meta/favourites.json'], errors)) {
            if (seen.has(record.id)) errors.push(`meta/favourites.json: duplicate id ${record.id}`);
            seen.add(record.id);
            records.push(record);
        }
    }
    return { records: errors.length ? [] : records, errors, manifest };
}
