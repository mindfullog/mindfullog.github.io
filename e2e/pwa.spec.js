import { test, expect } from './fixtures.js';
import { createServer } from 'node:http';
import { loadControlled } from './helpers.js';

// Proxies the dev server and lets a test change the VERSION that sw.js reports.
async function startProxy(baseURL) {
    const state = { version: null };
    const server = createServer(async (req, res) => {
        const upstream = await fetch(new URL(req.url, baseURL));
        let body = Buffer.from(await upstream.arrayBuffer());
        if (state.version && new URL(req.url, baseURL).pathname === '/sw.js') {
            body = Buffer.from(body.toString().replace(/^const VERSION = '[^']*'/m, `const VERSION = '${state.version}'`));
        }
        res.writeHead(upstream.status, { 'Content-Type': upstream.headers.get('content-type'), 'Cache-Control': 'no-store' }).end(body);
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    return { state, server, origin: `http://localhost:${server.address().port}` };
}

test('the app reloads and renders while offline', async ({ page, context }) => {
    await loadControlled(page);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('the manifest is valid and its icons load', async ({ page, request }) => {
    await page.goto('/');
    const href = await page.locator('link[rel=manifest]').getAttribute('href');
    const manifest = await (await request.get(`/${href}`)).json();
    expect(manifest).toMatchObject({ name: 'Mindful Log', start_url: './', scope: './', display: 'standalone' });
    expect(manifest.icons.map(icon => icon.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(manifest.icons.some(icon => icon.purpose === 'maskable')).toBe(true);
    for (const icon of manifest.icons) {
        expect((await request.get(`/${icon.src}`)).ok()).toBe(true);
    }
});

test('a new VERSION shows the update banner, and Reload switches to it', async ({ page, baseURL }) => {
    const proxy = await startProxy(baseURL);
    const current = (await (await fetch(`${baseURL}/sw.js`)).text()).match(/^const VERSION = '([^']*)'/m)[1];
    try {
        await page.goto(`${proxy.origin}/`);
        await page.evaluate(() => navigator.serviceWorker.ready);
        await page.reload();
        await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
        expect(await page.evaluate(() => caches.keys())).toEqual([`mindfullog-${current}`]);
        await expect(page.getByTestId('update-banner')).toHaveCount(0);

        proxy.state.version = 'next';
        await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());

        const banner = page.getByTestId('update-banner');
        await expect(banner).toContainText('New version available');
        expect(await page.evaluate(() => caches.keys())).toContain(`mindfullog-${current}`);

        await Promise.all([page.waitForEvent('load'), banner.getByRole('button', { name: 'Reload' }).click()]);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect.poll(() => page.evaluate(() => caches.keys())).toEqual(['mindfullog-next']);
        await expect(page.getByTestId('update-banner')).toHaveCount(0);
    } finally {
        proxy.server.close();
    }
});

test('code older than the database shows an update screen instead of a broken page', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.evaluate(() => new Promise((resolve, reject) => {
        const request = indexedDB.open('mindfullog', 99);
        request.onsuccess = () => { request.result.close(); resolve(); };
        request.onerror = () => reject(request.error);
    }));
    await page.evaluate(() => location.reload());
    await page.waitForLoadState();
    const screen = page.getByTestId('startup-error');
    await expect(screen).toBeVisible();
    await expect(screen.getByRole('heading', { name: 'Update needed' })).toBeVisible();
    await expect(page.getByTestId('startup-error-action')).toHaveText('Update');
});
