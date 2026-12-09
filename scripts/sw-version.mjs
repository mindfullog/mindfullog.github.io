import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const swUrl = new URL('sw.js', root);

// A short hash of every precached file, so a changed file always changes the cache name.
export async function computeVersion() {
    const source = await readFile(swUrl, 'utf8');
    const { PRECACHE } = runInNewContext(`${source}\n;({ PRECACHE })`, { self: { addEventListener() {} } });
    const hash = createHash('sha256');
    for (const file of [...PRECACHE].sort()) hash.update(await readFile(new URL(file, root)));
    return hash.digest('hex').slice(0, 12);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const version = await computeVersion();
    const source = await readFile(swUrl, 'utf8');
    await writeFile(swUrl, source.replace(/^const VERSION = '[^']*';/m, `const VERSION = '${version}';`));
    console.log(`sw.js VERSION = ${version}`);
}
