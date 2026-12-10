import { withSignifier, parse } from './signifiers.js';

export const TOOLBAR_SYMBOLS = ['.', 'o', '-', '<', 'x', '!', '='];

// What a toolbar symbol does to a block's text: a signifier is set as if typed at the start, `[[` and `/` go in at the caret.
export function toolbarEdit(text, caret, symbol) {
    if (TOOLBAR_SYMBOLS.includes(symbol)) {
        const next = withSignifier(text, symbol);
        return { text: next, caret: Math.max(0, caret + next.length - text.length) };
    }
    const before = text.slice(0, caret);
    const insert = symbol === '[[' ? '[[]]' : before === '' || /\s$/.test(before) ? '/' : ' /';
    const at = symbol === '[[' ? 2 : insert.length;
    return { text: before + insert + text.slice(caret), caret: caret + at };
}

const PHONE = '(max-width: 899.98px)';

// The symbol toolbar above the keyboard, shown on the phone layout while a block is being edited (SPEC §8.1).
export function installToolbar() {
    const bar = document.querySelector('[data-phone-toolbar]');
    if (!bar) return;
    const phone = window.matchMedia(PHONE);
    const isBlock = element => element instanceof HTMLTextAreaElement && element.classList.contains('block-text');
    // Sits on top of the bottom bar, which stays usable.
    const show = on => {
        bar.hidden = !on;
        if (on) bar.style.bottom = `${document.querySelector('.app-nav')?.offsetHeight ?? 0}px`;
    };
    document.addEventListener('focusin', event => show(isBlock(event.target) && phone.matches));
    document.addEventListener('focusout', event => {
        if (!bar.contains(event.relatedTarget) && !isBlock(event.relatedTarget)) show(false);
    });
    // The textarea keeps the focus, so the keyboard stays open.
    bar.addEventListener('pointerdown', event => event.preventDefault());
    bar.addEventListener('mousedown', event => event.preventDefault());
    bar.addEventListener('click', event => {
        const symbol = event.target.closest('[data-symbol]')?.dataset.symbol;
        const textarea = document.activeElement;
        if (!symbol || !isBlock(textarea)) return;
        if (symbol === 'indent' || symbol === 'outdent') {
            textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: symbol === 'outdent', bubbles: true, cancelable: true }));
            return;
        }
        // Completing an open task goes the Ctrl-Enter way, so a recurring task gets its next occurrence and sub-tasks are offered.
        if (symbol === 'x' && parse(textarea.value).signifier === '.') {
            textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true }));
            return;
        }
        const { text, caret } = toolbarEdit(textarea.value, textarea.selectionStart, symbol);
        textarea.value = text;
        textarea.setSelectionRange(caret, caret);
        textarea.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
    });
}

let installEvent = null;
globalThis.window?.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installEvent = event;
    window.dispatchEvent(new Event('install-available'));
});

const standalone = () => window.matchMedia('(display-mode: standalone)').matches;

export async function storagePersisted() {
    try { return (await navigator.storage?.persisted?.()) ?? null; } catch { return null; }
}

// Asks the browser to keep the data; refusal or a missing API changes nothing (SPEC §4.3).
export async function requestPersist() {
    try {
        if (await storagePersisted() === false) await navigator.storage.persist();
    } catch {}
}

// Settings: installing the app and whether the browser keeps the data.
export function phoneSettings() {
    return {
        installed: standalone(),
        canInstall: Boolean(installEvent),
        persisted: null,
        async init() {
            window.addEventListener('install-available', () => { this.canInstall = Boolean(installEvent); });
            window.addEventListener('appinstalled', () => { this.installed = true; this.canInstall = false; });
            this.persisted = await storagePersisted();
        },
        async install() {
            const prompt = installEvent;
            installEvent = null;
            this.canInstall = false;
            if (!prompt) return;
            prompt.prompt();
            const { outcome } = await prompt.userChoice;
            if (outcome === 'accepted') this.installed = true;
        },
    };
}
