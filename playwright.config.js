import { defineConfig } from '@playwright/test';

const port = Number(process.env.PORT) || 4173;
const relayPort = Number(process.env.RELAY_PORT) || port + 3274;
process.env.RELAY_URL = `ws://localhost:${relayPort}`;

export default defineConfig({
    testDir: 'e2e',
    webServer: [
        { command: 'npm run serve', url: `http://localhost:${port}`, reuseExistingServer: !process.env.CI },
        { command: `RELAY_PORT=${relayPort} node scripts/relay.mjs`, url: `http://localhost:${relayPort}`, reuseExistingServer: !process.env.CI },
    ],
    use: { baseURL: `http://localhost:${port}` },
    projects: [
        { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } } },
        { name: 'phone', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    ],
});
