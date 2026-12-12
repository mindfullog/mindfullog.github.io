// Per-device look (theme and accent colour), kept in localStorage and never synced.
// A classic script loaded in <head>, so the saved look applies before the first paint.
(() => {
    const PRESETS = ['blue', 'violet', 'green', 'orange', 'rose', 'teal'];
    const BACKGROUNDS = ['dotted', 'lined', 'doodles', 'stamps', 'image'];
    const SURFACE = { light: [255, 255, 255], dark: [28, 29, 34] };

    const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
    // False when the value could not be stored (a background image over the storage quota).
    const write = (key, value) => {
        try {
            value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value);
            return true;
        } catch {
            return false;
        }
    };

    function hslToRgb(h, s, l) {
        const k = n => (n + h / 30) % 12;
        const a = s * Math.min(l, 1 - l);
        return [0, 8, 4].map(n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))));
    }

    const luminance = rgb => {
        const [r, g, b] = rgb.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a, b) => {
        const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
        return (hi + 0.05) / (lo + 0.05);
    };

    // Lightness moves away from the surface until accent text on it reads at 4.5:1 (yellows and cyans need it).
    function customAccent(hue, dark) {
        const surface = dark ? SURFACE.dark : SURFACE.light;
        let lightness = dark ? 0.65 : 0.45;
        let accent = hslToRgb(hue, 0.7, lightness);
        while (contrast(accent, surface) < 4.5) accent = hslToRgb(hue, 0.7, lightness += dark ? 0.02 : -0.02);
        return {
            accent,
            'accent-ink': dark ? hslToRgb(hue, 0.6, 0.1) : [255, 255, 255],
            'accent-soft': dark ? hslToRgb(hue, 0.35, 0.2) : hslToRgb(hue, 0.8, 0.94),
        };
    }

    function apply() {
        const root = document.documentElement;
        const theme = read('theme');
        const accent = read('accent');
        if (theme === 'dark' || theme === 'light') root.dataset.theme = theme;
        else delete root.dataset.theme;
        if (PRESETS.includes(accent)) root.dataset.accent = accent;
        else delete root.dataset.accent;
        for (const name of ['accent', 'accent-ink', 'accent-soft']) root.style.removeProperty(`--c-${name}`);
        if (accent === 'custom') {
            const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
            for (const [name, rgb] of Object.entries(customAccent(Number(read('accent-hue')) || 0, dark))) root.style.setProperty(`--c-${name}`, rgb.join(' '));
        }
        const background = read('background');
        const image = read('background-image');
        if (BACKGROUNDS.includes(background) && (background !== 'image' || image)) root.dataset.background = background;
        else delete root.dataset.background;
        if (background === 'image' && image) root.style.setProperty('--bg-image', `url("${image}")`);
        else root.style.removeProperty('--bg-image');
        const meta = document.querySelector('meta[name="theme-color"]');
        const current = getComputedStyle(root).getPropertyValue('--c-accent').trim();
        if (meta && current) meta.content = `rgb(${current.split(/\s+/).join(', ')})`;
    }

    globalThis.appearance = {
        PRESETS,
        BACKGROUNDS,
        customAccent,
        contrast,
        read,
        set(key, value) {
            const stored = write(key, value);
            apply();
            return stored;
        },
    };

    if (typeof document !== 'undefined') {
        apply();
        matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply);
    }
})();
