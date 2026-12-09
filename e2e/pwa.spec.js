import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';

// Proxies the dev server and lets a test change the VERSION that sw.js reports.
async function startProxy(baseURL) {
    const state = { version: '1' };
    const server = createServer(async (req, res) => {
        const upstream = await fetch(new URL(req.url, baseURL));
        let body = Buffer.from(await upstream.arrayBuffer());
        if (new URL(req.url, baseURL).pathname === '/sw.js') {
            body = Buffer.from(body.toString().replace("const VERSION = '1'", `const VERSION = '${state.version}'`));
        }
        res.writeHead(upstream.status, { 'Content-Type': upstream.headers.get('content-type'), 'Cache-Control': 'no-store' }).end(body);
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    return { state, server, origin: `http://localhost:${server.address().port}` };
}

async function loadControlled(page) {
    await page.goto('/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
}

test('the app reloads and renders while offline', async ({ page, context }) => {
    await loadControlled(page);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Mindfullog' })).toBeVisible();
});

test('the manifest is valid and its icons load', async ({ page, request }) => {
    await page.goto('/');
    const href = await page.locator('link[rel=manifest]').getAttribute('href');
    const manifest = await (await request.get(`/${href}`)).json();
    expect(manifest).toMatchObject({ name: 'Mindfullog', start_url: './', scope: './', display: 'standalone' });
    expect(manifest.icons.map(icon => icon.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(manifest.icons.some(icon => icon.purpose === 'maskable')).toBe(true);
    for (const icon of manifest.icons) {
        expect((await request.get(`/${icon.src}`)).ok()).toBe(true);
    }
});

test('a new VERSION shows the update banner, and Reload switches to it', async ({ page, baseURL }) => {
    const proxy = await startProxy(baseURL);
    try {
        await page.goto(`${proxy.origin}/`);
        await page.evaluate(() => navigator.serviceWorker.ready);
        await page.reload();
        await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
        expect(await page.evaluate(() => caches.keys())).toEqual(['mindfullog-1']);
        await expect(page.getByTestId('update-banner')).toHaveCount(0);

        proxy.state.version = '2';
        await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());

        const banner = page.getByTestId('update-banner');
        await expect(banner).toContainText('New version available');
        expect(await page.evaluate(() => caches.keys())).toContain('mindfullog-1');

        await Promise.all([page.waitForEvent('load'), banner.getByRole('button', { name: 'Reload' }).click()]);
        await expect(page.getByRole('heading', { name: 'Mindfullog' })).toBeVisible();
        await expect.poll(() => page.evaluate(() => caches.keys())).toEqual(['mindfullog-2']);
        await expect(page.getByTestId('update-banner')).toHaveCount(0);
    } finally {
        proxy.server.close();
    }
});
