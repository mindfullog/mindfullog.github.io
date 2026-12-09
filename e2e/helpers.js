import { expect } from '@playwright/test';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function today() {
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    return { title: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`, weekday: WEEKDAYS[now.getDay()] };
}

export const texts = page => page.getByTestId('block').evaluateAll(
    blocks => blocks.map(block => block.querySelector('textarea')?.value ?? block.textContent.trim()),
);

// Playwright types and reloads within milliseconds, faster than IndexedDB commits a write. A person cannot, so
// give the write 100ms, far below the time between a keystroke and Cmd-R.
export async function reload(page) {
    await page.waitForTimeout(100);
    await page.reload();
}

export async function loadControlled(page) {
    await page.goto('/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
}
