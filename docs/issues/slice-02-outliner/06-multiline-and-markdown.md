# 06 — Multi-line blocks and markdown rendering

Type: AFK
**Status:** DONE

## Parent

Slice 02 README. Reference: SPEC §4.1 (marked + DOMPurify), §7.2 (`text` can contain newlines), §8.3 (Shift-Enter), §11.

## What to build

- **Shift-Enter** inserts a newline inside the block; the textarea autosizes. Enter still makes a new block.
- **Rendering**: a block that does not have focus is rendered as markdown: `marked`, then `DOMPurify`, then Alpine `x-html`. Vendor both libraries as pinned ESM files in `vendor/`, record them in `vendor/VERSIONS.md` with source and SHA-256, and add them to the service worker precache.
- **Sanitising**: the DOMPurify config must strip Alpine attributes (`x-*`, `@*`, `:*`) as well as its defaults, and links open safely (`rel="noopener noreferrer"`). Rendering is inline-friendly: a single-line block does not get a wrapping `<p>` margin that breaks the outline layout.
- Clicking a rendered block still focuses its raw text; clicking a link inside it follows the link instead.

Put the render function in its own small module. Test with `node --test` what can run without a DOM (marked output); test sanitising (Alpine attributes and `<script>` removed) in a Playwright test, since DOMPurify needs a DOM.

## Acceptance criteria

- [x] A multi-line block with `**bold**` renders bold and keeps its line breaks after a reload.
- [x] A block containing `<img src=x onerror=alert(1)>` or `<div x-data @click="...">` renders without the handler or Alpine attributes (Playwright).
- [x] `vendor/VERSIONS.md` lists marked and DOMPurify with pinned versions and hashes.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

None - can start immediately.
