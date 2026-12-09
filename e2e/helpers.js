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

export const depths = page => page.getByTestId('block').evaluateAll(blocks => blocks.map(block => Number(block.dataset.depth)));

// Playwright reloads within milliseconds of the last keystroke, and a reload cancels an IndexedDB transaction that
// has not committed yet: no code can prevent that, so wait until what is on screen is readable from IndexedDB.
// The app writes on every input, blur and pagehide; a person needs far longer than a commit takes to reach Cmd-R.
export async function reload(page) {
    await expect.poll(() => page.evaluate(async () => {
        const { blocksOfPage } = await import('/src/store.js');
        const { pageId, journalTitle } = await import('/src/records.js');
        const stored = (await blocksOfPage(pageId(journalTitle(new Date())))).map(block => block.data.text);
        const shown = [...(document.querySelector('[data-testid=day]')?.querySelectorAll('[data-testid=block]') ?? [])].map(block => block.querySelector('textarea')?.value ?? block.textContent.trim());
        const comparable = list => list.filter(text => text !== '').sort().join('\n');
        return comparable(stored) === comparable(shown);
    })).toBe(true);
    await page.reload();
}

export async function loadControlled(page) {
    await page.goto('/');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
}
