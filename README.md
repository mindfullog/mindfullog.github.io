# mindfullog.github.io

## Development

- `npm test`: unit tests (`node --test`).
- `npm run e2e`: Playwright tests against the dev server (`npm run serve`, started automatically).
- `npm run build:css`: rebuild `vendor/tailwind.css` after changing classes in `index.html`, `src/*.js` or `src/app.src.css`.
- `npm run sw:version`: rewrite `VERSION` in `sw.js` to the hash of the precached files. Run it after every change to a precached file (anything listed in `PRECACHE`, including `vendor/tailwind.css`); `npm test` fails while `VERSION` is stale.
