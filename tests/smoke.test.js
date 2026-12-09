import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('index.html has no Content-Security-Policy meta tag (SPEC U21)', async () => {
    const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
    assert.doesNotMatch(html, /http-equiv=["']Content-Security-Policy/i);
});
