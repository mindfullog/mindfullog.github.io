import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../src/appearance.js';

const { customAccent, contrast } = globalThis.appearance;

test('a custom accent reads at 4.5:1 on the surface for every hue, light and dark', () => {
    for (let hue = 0; hue < 360; hue += 5) {
        assert.ok(contrast(customAccent(hue, false).accent, [255, 255, 255]) >= 4.5, `light ${hue}`);
        assert.ok(contrast(customAccent(hue, true).accent, [28, 29, 34]) >= 4.5, `dark ${hue}`);
    }
});

test('accent ink reads on the accent', () => {
    for (let hue = 0; hue < 360; hue += 5) {
        for (const dark of [false, true]) {
            const colours = customAccent(hue, dark);
            assert.ok(contrast(colours['accent-ink'], colours.accent) >= 4.5, `${dark ? 'dark' : 'light'} ${hue}`);
        }
    }
});
