# Vendored dependencies

Every version is pinned exactly and the outputs are committed. `tailwind.css` is built in the repo (see below). Nothing is fetched at runtime.

| File | Library | Version | Source | SHA-256 |
|---|---|---|---|---|
| alpine.esm.js | Alpine.js (standard build, not the CSP build; SPEC U21) | 3.14.9 | https://registry.npmjs.org/alpinejs/-/alpinejs-3.14.9.tgz (`dist/module.esm.min.js`), copied unchanged from tacitwebapp `vendor/alpine.esm.js` | f00594ce50655463ddfda0de294457e8c0fad36f1896182f66f6cea7db36b93c |
| tailwind.css | Tailwind CSS (compiled from `src/app.src.css`) | 3.4.17 (dev dependency) | `npm run build:css` | built output, see below |

## Regenerate

```
# alpine.esm.js: build in a scratch directory
npm i alpinejs@3.14.9
cp node_modules/alpinejs/dist/module.esm.min.js vendor/alpine.esm.js

# tailwind.css: run from the repo root after `npm install`
npm run build:css   # tailwindcss -c tailwind.config.js -i src/app.src.css -o vendor/tailwind.css --minify
```

Re-run `npm run build:css` after adding classes to `index.html` or the `src/*.js` files, or after editing `tailwind.config.js` or `src/app.src.css`.
