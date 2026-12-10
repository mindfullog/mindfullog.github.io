# 01 — Repo scaffold

Type: AFK
**Status:** DONE

## Parent

Slice 01 README. Reference: SPEC §4.1, §11 (U21), §12; tacit repo `~/dev/src/tacitwebapp.github.io` (`package.json`, `tailwind.config.js`, `vendor/VERSIONS.md`, `index.html`).

## What to build

The empty app that later issues fill in. Plain ES modules, no bundler, static files served from the repo root.

- `package.json` (`"type": "module"`, private) with scripts:
  - `test`: `node --test tests/*.test.js`
  - `build:css`: Tailwind 3.4.17 CLI, `src/app.src.css` → `vendor/tailwind.css`, minified
  - `e2e`: `playwright test`
  - `serve`: a static server on a fixed port for local use and Playwright (`npx http-server` or a tiny `scripts/serve.mjs` on `node:http`; prefer the latter, no extra dependency)
- Dev dependencies pinned exactly: `tailwindcss@3.4.17`, `@playwright/test` (a stable version at least two weeks old; Chromium only).
- `playwright.config.js`: `webServer` runs `npm run serve`; projects for desktop (1280px) and phone (390×844).
- `vendor/alpine.esm.js`: standard Alpine 3.14.9 ESM build, copied from tacit's `vendor/` (same SHA-256). `vendor/VERSIONS.md` in tacit's format.
- `tailwind.config.js` and `src/app.src.css` adapted from tacit (colour tokens, `desk:` breakpoint at 900px). No custom font needed.
- `index.html`: loads `vendor/tailwind.css` and `src/main.js`; no CSP meta tag (U21). `src/main.js` registers an Alpine component and starts Alpine; shows "Mindful Log".
- `.gitignore`: `node_modules`, `test-results`, `playwright-report`.
- One trivial `tests/smoke.test.js` so `npm test` passes.
- `.nojekyll` at the root so GitHub Pages serves files as-is.

## Acceptance criteria

- [x] `npm install && npm test && npm run build:css` succeed.
- [x] `npm run serve` serves the page; it shows "Mindful Log" with no console errors.
- [x] `vendor/VERSIONS.md` lists every vendored file with version, source and SHA-256.

## Blocked by

None.
