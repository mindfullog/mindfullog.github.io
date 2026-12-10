# Vendored dependencies

Every version is pinned exactly and the outputs are committed. `tailwind.css` is built in the repo (see below). Nothing is fetched at runtime.

| File | Library | Version | Source | SHA-256 |
|---|---|---|---|---|
| alpine.esm.js | Alpine.js (standard build, not the CSP build; SPEC U21) | 3.14.9 | https://registry.npmjs.org/alpinejs/-/alpinejs-3.14.9.tgz (`dist/module.esm.min.js`), copied unchanged from tacitwebapp `vendor/alpine.esm.js` | f00594ce50655463ddfda0de294457e8c0fad36f1896182f66f6cea7db36b93c |
| marked.esm.js | marked (Markdown parser) | 18.3.0 | https://registry.npmjs.org/marked/-/marked-18.3.0.tgz (`lib/marked.esm.js`), copied unchanged | 4d2d824f3035e79b6887380d88c6c9ca0958215d1f4f6c053c562d60babc7172 |
| minisearch.esm.js | MiniSearch (full-text search index, MIT) | 7.1.2 | https://registry.npmjs.org/minisearch/-/minisearch-7.1.2.tgz (SHA-256 dec2aa69c1874d774473e161562a3bbe08a18a9e98725847681f15daf1967f54, `dist/es/index.js`), copied unchanged under a `.js` name | e87dfe790d3d11106d658ff6cef8f5561d1a6f4145d8645af6f909bdf1eb29f0 |
| purify.esm.js | DOMPurify (HTML sanitiser) | 3.5.0 | https://registry.npmjs.org/dompurify/-/dompurify-3.5.0.tgz (`dist/purify.es.mjs`), copied unchanged under a `.js` name | 5e8c53cd086a012531fc754ee6a7ad7a02e8a06fc4dadd805b912e128c3f6c58 |
| textarea-caret.esm.js | textarea-caret (caret pixel position in a textarea, MIT) | 3.1.0 | https://registry.npmjs.org/textarea-caret/-/textarea-caret-3.1.0.tgz (`index.js`, SHA-256 fc05ead99ee1289822987c3186928304d94a5fa52ffe6fc37f5581b812ed4bde), wrapped as an ES module, see below | 78de1c4b5d51ddc657bd112eff731032a48f070f39625f67c0c8d138e86de2a8 (the wrapped file) |
| fflate.esm.js | fflate (zip and unzip, MIT) | 0.8.2 | https://registry.npmjs.org/fflate/-/fflate-0.8.2.tgz (SHA-256 61fd5061e2fc8e5e3e3129f7f2fec7bd78a313e1bf4becbf1cc1cc9998d141dc, `esm/browser.js`), copied unchanged | 8cc1f687e0159e977addb6b85e274dbd11e622cf151f4fcb7b85d49622ea43e7 |
| chrono.esm.js | chrono-node (natural-language date parser, MIT; English only) | 2.10.3 | https://registry.npmjs.org/chrono-node/-/chrono-node-2.10.3.tgz (integrity sha512-MOfrzXgSMZTH4SZ5gyRKQCVwiCrCKY+uYkSJiWoRLXS88DA6WGJm8UjgS+VVEuUQeew/UUXaxrO+SeDn/WCisg==), bundled with esbuild 0.25.0, see below | 5372d136efa1e6cda0fee893ae658541b33b4ed387bb209ade420b1ffc34486a (the bundle) |
| fullcalendar.global.min.js | FullCalendar standard bundle (dayGrid, timeGrid, list, multiMonth, interaction; MIT). A classic script that defines `window.FullCalendar` and injects its own CSS; loaded by a `<script defer>` tag in `index.html`, not imported | 6.1.20 | https://registry.npmjs.org/fullcalendar/-/fullcalendar-6.1.20.tgz (SHA-256 d75d4ae9201f73f82b20a34dd1dc9e0dbc4acea48e4a200d4822652e03d4d163, `index.global.min.js`), copied unchanged under a different name | b101204ba23e14478e957e284d58bba96fc7311021d0eeaf89fa5e65720c46c8 |
| chart.umd.min.js | Chart.js (charts, MIT). A classic script that defines `window.Chart`; loaded by a `<script defer>` tag in `index.html`, not imported | 4.4.7 | https://registry.npmjs.org/chart.js/-/chart.js-4.4.7.tgz (SHA-256 af01b7afdbb70017c079b0dc78ef883f860d28fa2644ed78906a39090d07134f, `dist/chart.umd.js`, which is already minified), copied unchanged under a different name | 2812cb8825fdc57469eb2f7bb055e9429244e599920511ee477e828499b632cb |
| trystero-nostr.js | Trystero (Nostr strategy, WebRTC peer rooms; MIT). Bundled with esbuild 0.24.2, no imports | 0.26.0 | https://registry.npmjs.org/trystero/-/trystero-0.26.0.tgz, copied unchanged from tacitwebapp `vendor/trystero-nostr.js` | df14e3aebddb90ffed458de7d3ebb4afbb775596829e98acf31a3bcd0d411e7a |
| nostr-tools.js | nostr-tools (+ @noble/hashes; MIT). Bundled with esbuild 0.24.2, no imports | 2.10.4 | https://registry.npmjs.org/nostr-tools/-/nostr-tools-2.10.4.tgz, copied unchanged from tacitwebapp `vendor/nostr-tools.js` | cedb66d718fb456e395bc4bf136ec15a219a63403d504d515725dcc2874d913d |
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

# minisearch.esm.js
npm i minisearch@7.1.2
cp node_modules/minisearch/dist/es/index.js vendor/minisearch.esm.js

# fflate.esm.js
npm i fflate@0.8.2
cp node_modules/fflate/esm/browser.js vendor/fflate.esm.js

# fullcalendar.global.min.js
npm i fullcalendar@6.1.20
cp node_modules/fullcalendar/index.global.min.js vendor/fullcalendar.global.min.js

# chart.umd.min.js
npm i chart.js@4.4.7
cp node_modules/chart.js/dist/chart.umd.js vendor/chart.umd.min.js

# trystero-nostr.js: build in a scratch directory (entry t.js)
npm i trystero@0.26.0 esbuild@0.24.2
echo "export { joinRoom, selfId } from 'trystero/nostr';" > t.js
npx esbuild t.js --bundle --format=esm --minify --outfile=vendor/trystero-nostr.js

# nostr-tools.js (entry n.js)
npm i nostr-tools@2.10.4 esbuild@0.24.2
printf "export { finalizeEvent, verifyEvent, getPublicKey, generateSecretKey } from 'nostr-tools/pure';\nexport * as nip19 from 'nostr-tools/nip19';\nexport { hexToBytes, bytesToHex } from '@noble/hashes/utils';\n" > n.js
npx esbuild n.js --bundle --format=esm --minify --outfile=vendor/nostr-tools.js

# chrono.esm.js: see "chrono bundle"

# textarea-caret.esm.js: see "textarea-caret wrapper"
npm i textarea-caret@3.1.0

# tailwind.css: run from the repo root after `npm install`
npm run build:css   # tailwindcss -c tailwind.config.js -i src/app.src.css -o vendor/tailwind.css --minify
```

## chrono bundle

chrono-node 2.10.3 has no runtime dependencies, but it is published as many modules, so `vendor/chrono.esm.js` is a single minified ES module bundled from it, with no imports. Only `parse` is exported, and the other locales are tree-shaken away. Build it in a scratch directory outside the repo:

```
npm init -y
npm i chrono-node@2.10.3 esbuild@0.25.0
echo "export { parse } from 'chrono-node';" > entry.js
npx esbuild entry.js --bundle --format=esm --minify --outfile=chrono.esm.js
cp chrono.esm.js vendor/chrono.esm.js
```

A different esbuild version can give different bytes: check the SHA-256 above against the bundle before replacing the file, and update it when the bundle changes.

## textarea-caret wrapper

textarea-caret is CommonJS (`module.exports = getCaretCoordinates`, or `window.getCaretCoordinates` when `module` is undefined), so it cannot be imported as it is. `vendor/textarea-caret.esm.js` is its `index.js`, byte for byte (the SHA-256 above is of that file, between the `begin` and `end` marker comments), with added lines around it: a header comment, `const module = { exports: {} };` and a begin marker before it, and an end marker and `export default module.exports;` after it. The tarball itself has SHA-256 e4c214ad799c3579d04b84fc5cf09a3b8acd9e6e5b47dce53b63606ec613b4ca. Rebuild it with:

```
{ printf '// textarea-caret 3.1.0 (MIT). Its index.js sits unchanged between the markers; the package is CommonJS, so the first line gives it a `module` to assign to and the last line exports the result.\nconst module = { exports: {} };\n// --- begin textarea-caret/index.js ---\n'
  cat node_modules/textarea-caret/index.js
  printf '// --- end textarea-caret/index.js ---\nexport default module.exports;\n'; } > vendor/textarea-caret.esm.js
```

Re-run `npm run build:css` after adding classes to `index.html` or the `src/*.js` files, or after editing `tailwind.config.js` or `src/app.src.css`.
