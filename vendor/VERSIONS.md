# Vendored dependencies

Every version is pinned exactly and the outputs are committed. `tailwind.css` is built in the repo (see below). Nothing is fetched at runtime.

| File | Library | Version | Source | SHA-256 |
|---|---|---|---|---|
| alpine.esm.js | Alpine.js (standard build, not the CSP build; SPEC U21) | 3.14.9 | https://registry.npmjs.org/alpinejs/-/alpinejs-3.14.9.tgz (`dist/module.esm.min.js`), copied unchanged from tacitwebapp `vendor/alpine.esm.js` | f00594ce50655463ddfda0de294457e8c0fad36f1896182f66f6cea7db36b93c |
| marked.esm.js | marked (Markdown parser) | 18.3.0 | https://registry.npmjs.org/marked/-/marked-18.3.0.tgz (`lib/marked.esm.js`), copied unchanged | 4d2d824f3035e79b6887380d88c6c9ca0958215d1f4f6c053c562d60babc7172 |
| purify.esm.js | DOMPurify (HTML sanitiser) | 3.5.0 | https://registry.npmjs.org/dompurify/-/dompurify-3.5.0.tgz (`dist/purify.es.mjs`), copied unchanged under a `.js` name | 5e8c53cd086a012531fc754ee6a7ad7a02e8a06fc4dadd805b912e128c3f6c58 |
| tailwind.css | Tailwind CSS (compiled from `src/app.src.css`) | 3.4.17 (dev dependency) | `npm run build:css` | built output, see below |

## Regenerate

```
# alpine.esm.js: build in a scratch directory
npm i alpinejs@3.14.9
cp node_modules/alpinejs/dist/module.esm.min.js vendor/alpine.esm.js

# marked.esm.js, purify.esm.js
npm i marked@18.3.0 dompurify@3.5.0
cp node_modules/marked/lib/marked.esm.js vendor/marked.esm.js
cp node_modules/dompurify/dist/purify.es.mjs vendor/purify.esm.js

# tailwind.css: run from the repo root after `npm install`
npm run build:css   # tailwindcss -c tailwind.config.js -i src/app.src.css -o vendor/tailwind.css --minify
```

Re-run `npm run build:css` after adding classes to `index.html` or the `src/*.js` files, or after editing `tailwind.config.js` or `src/app.src.css`.
