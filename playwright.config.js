import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: 'e2e',
    webServer: { command: 'npm run serve', url: 'http://localhost:4173', reuseExistingServer: !process.env.CI },
    use: { baseURL: 'http://localhost:4173' },
    projects: [
        { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1280, height: 800 } } },
        { name: 'phone', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    ],
});
