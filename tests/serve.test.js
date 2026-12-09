import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/serve.mjs', import.meta.url));
const port = 4900 + (process.pid % 90);
let server;

before(async () => {
    server = spawn(process.execPath, [script], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
    await once(server.stdout, 'data');
});

after(() => server.kill());

const get = path => fetch(`http://localhost:${port}${path}`);

test('serves the manifest and icons with their own content types', async () => {
    assert.equal((await get('/manifest.webmanifest')).headers.get('content-type'), 'application/manifest+json');
    assert.equal((await get('/icons/icon-192.png')).headers.get('content-type'), 'image/png');
});

test('a malformed URI answers 400 and the server keeps running', async () => {
    assert.equal((await get('/%E0%A4%A')).status, 400);
    assert.equal((await get('/')).status, 200);
});
