# Mindful Log — Product & Technical Spec

Status: Draft · 2026-12-09 (revised for the block-based UI)
Vocabulary: see [GLOSSARY.md](GLOSSARY.md). Terms in **bold** are glossary terms.
Decisions: see [adr/](adr/). The decision log from the design session is in §14.

## 1. Summary

Mindful Log replaces the Python `~/diary` app (FastAPI UI, CLI, SQLite index, git sync). That app needed a Python backend running on every machine. Mindful Log is a static site on GitHub Pages (`mindfullog.github.io`) and needs no backend.

- Each **node** keeps its own copy of the data in IndexedDB, encrypted with a **data key** that is unlocked by a per-node **local passphrase**.
- Nodes of the same **account** sync directly over WebRTC, using Trystero with the Nostr strategy. Nostr relays only carry connection setup and never store data.
- A new node joins an account through **pairing**. An existing node shows a **pairing code** and the user types it into the new node by hand.
- For long-term storage, a node downloads an **export** zip and the `mindfullog-commit` CLI commits it to a private **data repo**.

The features are those of the old diary app, minus the LLM features. The interface is new: **one polymorphic journal screen**, Logseq-style. Every line is a **block**, and its Bullet Journal signifier (`.` task, `o` event, `<` scheduled and so on) or a `/` action decides what the line is (§8).

## 2. Goals and non-goals

### Goals
- **Local-first.** Every feature works with no network and no other node. Sync catches up whenever two nodes are open at the same time.
- No backend. Static files on GitHub Pages, with no build step for app code (only the Tailwind CSS is built).
- No third-party code at runtime. All dependencies are pinned and vendored, as in tacit.
- Diary content is never sent to, or stored by, any third party except the user's own private data repo.
- Adding a device requires a node that is already in the account, plus a code the user copies by hand.
- A lost device can be removed from the account.
- Low friction to capture: open the app, type a line on today's page, done. No switching screens to enter data.
- Works on desktop (Chrome, Safari, Firefox) and as an installed PWA on phones (iOS Safari, Android Chrome).
- Export produces readable git diffs and can be imported back.

### Non-goals
- Calling an LLM, or replacing `smart_process`, `diary habit stacks` or text synthesis in reviews.
- Storing data on relays, or any asynchronous mailbox. Sync needs two nodes online at the same time ([ADR 0001](adr/0001-live-only-webrtc-transport.md)).
- Server-sent Web Push. Only notifications generated locally (§8.12).
- Sharing between different people. One account is one person.
- Migrating data from `~/diary`. Mindful Log starts empty, and the old app keeps running for the `/do*` Claude skills.
- Recovering an account when no node and no export is left.
- Merging text character by character (CRDT). Conflicts are handled with **conflict blocks** ([ADR 0003](adr/0003-per-record-lww-with-hlc.md)).
- Encrypting the export. The data repo is private and holds plaintext, as `~/diary` does today.

## 3. Threat model

| Threat | Handled by |
|---|---|
| Relay operators or the public reading diary content | Relays only see Trystero signaling, which is encrypted with the room password. Data travels over WebRTC (DTLS) between peers. |
| Someone joining the account by guessing a secret | There is no username or passphrase to guess. Joining needs the 256-bit account key, or a live 80-bit pairing code that is used once ([ADR 0002](adr/0002-pairing-code-and-account-key.md)). |
| Offline brute force of a pairing code taken from relay traffic | 80 bits of entropy, a 5-minute lifetime, and the code is destroyed after one attempt. |
| Disk or profile theft while the node is locked | Records and the account key are encrypted with the DEK. The DEK is wrapped by a PBKDF2 key derived from the local passphrase. |
| Lost or stolen device | Revocation and key rotation, plus a best-effort remote wipe (§6.5). |

**Accepted risks**

- While a session is active, anyone with the unlocked device, or a copy of its browser profile, can read the data. The idle timeout (default 7 days) limits how long this window lasts.
- A revoked node keeps everything it already had. Remote wipe only works with an unmodified app that connects while another node is online.
- A thief who runs a modified client with the old account key can send a forged wipe to a legitimate node that was offline during the rotation. That node loses only edits it had not synced yet, because its other data still exists on the other nodes.
- Synced content is rendered as markdown. Every rendered HTML string goes through DOMPurify (§4.2).
- The data repo contains plaintext. Its security is the security of the GitHub account.

## 4. Architecture

### 4.1 Stack

The stack is copied from tacitwebapp: plain ES modules with no bundler, the vendored ESM build of Alpine.js, Tailwind 3 built into `vendor/tailwind.css`, and `node --test` for pure modules. The repo is new. Modules from tacit are copied and adapted, not forked.

Vendored dependencies. Every version is pinned exactly:

| Library | Use |
|---|---|
| Alpine.js 3.x | UI |
| Trystero (Nostr strategy) | WebRTC rooms |
| nostr-tools 2.x | Device signing keys (secp256k1 Schnorr) for wipe and rotate commands |
| fflate | Building and reading export zips |
| marked + DOMPurify | Rendering markdown |
| MiniSearch | In-memory full-text search (Cmd-K palette) |
| chrono-node | Natural-language dates in block text (English) |
| textarea-caret (MIT) | Pixel position of the caret in a textarea, for placing autocomplete popups |
| Chart.js | Habit dashboard |
| FullCalendar 6.x (MIT standard bundle, `index.global.min.js`) | Calendar screen: day, week and month views (slice 06); create, edit and drag to reschedule (slice 19). Loaded with a script tag, because its ESM packages use bare imports and there is no bundler |

### 4.2 Modules

`index.html` loads `src/main.js`. Modules marked *pure* do not touch the DOM, storage or the network, and they have `node --test` tests.

| File | Responsibility | Pure |
|---|---|---|
| `hlc.js` | Create, compare and receive HLC values | yes |
| `merge.js` | LWW decision, concurrency detection, conflict blocks | yes |
| `records.js` | Record schemas, validation, deterministic IDs, page-title normalisation | yes |
| `signifiers.js` | Parse a block's text into its signifier, priority, recurrence, date phrase, time, links and markers | yes |
| `dates.js` | chrono-node plus the custom formats, resolving a phrase to a day, month or year | yes |
| `recurrence.js` | Next occurrence, and expanding occurrences over a range | yes |
| `outline.js` | Building the tree, fractional ordering, tree repair, indent, outdent, move, delete subtree | yes |
| `views.js` | Queries: open tasks, scheduled here, calendar, future log, open from earlier, linked references | yes |
| `actions.js` | `/` actions: migrate, schedule, goal, move, completing a recurring task, rename page | yes |
| `habits.js` | Parsing habit entries and habit pages, the Today chips | yes |
| `habit-stats.js` | The entries of a habit, its chart series by day, week and month, and its streaks | yes |
| `habit-dashboard.js` | One card for each habit page: its goal, streaks and chart series | yes |
| `habits-screen.js` | Habits screen: the cards and their Chart.js charts | – |
| `timers.js` | Timer state machine computed from timestamps | yes |
| `review.js` | Review statistics, link audit | yes |
| `properties.js` | Parse and write `key:: value` lines | yes |
| `vcard.js` | Parse and write vCard 3.0, mapping to contact properties, fill-blanks merge | yes |
| `export-tree.js` | Map pages and blocks to outline markdown and back | yes |
| `crypto.js` | HKDF derivations, PBKDF2 wrap and unwrap, AES-GCM record encryption, pairing MAC | yes (WebCrypto is available in Node) |
| `pairing-code.js` | Generate, format and parse Crockford base32 codes | yes |
| `store.js` | IndexedDB access, encryption at rest, sessions | – |
| `vault.js` | Passphrase setup, unlock, lock, idle timer, change passphrase, reset node | – |
| `sync.js` | Leader election, sync room, digest exchange, live broadcast | – |
| `pairing.js` | Pairing room protocol on both sides | – |
| `devices.js` | Device list, revocation, rotation, old-room listeners, wipe | – |
| `search.js` | Building and querying the MiniSearch index | – |
| `export.js` | Download and import of zips, and the Settings screen's Data section | – |
| `notify.js` | Notification permission and local notifications | – |
| `editor.js` | Block editor: textarea focus, keys, `/` and `[[` menus, undo stack, phone symbol toolbar | – |
| `app.js`, `ui-*.js` | Alpine components for each screen, palette, timer overlay | – |
| `block-editor.js` | Editing logic every screen shares: saving, undo, focus, the `/` popup, the keys that edit one block. Spread into a screen's Alpine data | – |
| `route.js` | Parse the URL hash into a screen and a day; build links to a day | yes |
| `session.js` | State shared by all screens in a session: the one HLC clock, the one undo stack, which screen has focus, saving records, showing an edit on the other screens | – |
| `shell.js` | The one `hashchange` listener, and which screen is showing | – |
| `tasks.js` | Tasks screen: lists open tasks from every page and edits them in place through `block-editor.js` | – |
| `page.js` | Page screen: opens a page from `#/page/<title>`, runs the Journal's outliner on it and lists its linked references | – |
| `toast.js` | The one toast: raised and lowered by window events, with action buttons and a timeout | – |
| `sw.js` | Service worker that caches the app shell for offline use | – |

### 4.3 Storage

There is one IndexedDB database, `mindfullog`, with these stores:

| Store | Key | Contents |
|---|---|---|
| `vault` | fixed | `{ salt, iterations, wrappedDek, deviceId, createdAt }` |
| `session` | fixed | `{ dek: CryptoKey (non-extractable), lastActive }` |
| `account` | fixed | `{ epoch, accountKeyCt, oldKeys: [{ epoch, keyCt }], deviceSecretCt }` (each value encrypted with the DEK) |
| `records` | `id` | `{ id, type, hlc, iv, ct }`, where `ct` is AES-GCM(DEK) over `{ base, deleted, data }` |
| `meta` | key | Local settings, last-synced time for each peer device |

`id`, `type` and `hlc` stay in plaintext, so the digest and filtering by type work without decrypting. All other fields are encrypted.

When the app opens, it requests `navigator.storage.persist()`. iOS keeps storage reliably only for an installed PWA, so the UI recommends installing on phones.

Settings that only matter to one node (pomodoro durations, idle timeout, relay URLs, notification preferences, theme) stay in `meta` and never sync.

## 5. Local vault

### 5.1 First run
1. The user picks **Create account** or **Pair with existing device**.
2. The user sets a local passphrase. There is a minimum length of 12, a strength hint, and a warning that forgetting it means resetting the node.
3. The node creates the DEK (random AES-GCM-256), a salt (16 bytes) and the KEK = PBKDF2-SHA256(passphrase, salt, 600 000). It wraps the DEK with AES-KW and stores `vault`.
4. The node creates `deviceId` (16 random bytes as hex) and a device signing key (nostr-tools `generateSecretKey`). The secret is stored encrypted under the DEK.
5. Create account: the node creates the account key at epoch 0, plus its own device record. Pair: see §6.2.

### 5.2 Sessions
- Unlocking unwraps the DEK, re-imports it as a non-extractable key, and stores it in `session` with `lastActive = now`.
- On load: if a session exists and `now - lastActive < idleTimeout`, the node opens without asking. Otherwise it deletes `session` and shows the lock screen.
- `lastActive` is updated on user input, at most once a minute. A timer checks the expiry every minute while the app is open.
- **Log out** is always visible in the top bar. It deletes `session`, clears data from memory and leaves the sync room.
- The idle timeout is a per-node setting: 1 hour, 1 day, 7 days (default), or 30 days.
- A locked node does not sync, because it cannot decrypt.

### 5.3 Passphrase maintenance
- Change passphrase: the current passphrase is required. The DEK is wrapped again. Records are not re-encrypted.
- Forgotten passphrase: the only option is **Reset node**, which deletes the IndexedDB database after a typed confirmation. The user can then pair again.

## 6. Account, pairing and devices

Key derivations use HKDF-SHA256 with the account key `AK` as the input key, an empty salt, and these info strings:

| Value | Info | Length |
|---|---|---|
| Sync room ID | `mindfullog/v1/room/<epoch>` | 16 bytes as hex |
| Sync room password | `mindfullog/v1/room-pw/<epoch>` | 32 bytes as base64url |

Trystero `appId` is `mindfullog.github.io`. Relays come from the node setting; if it is empty, Trystero's defaults apply. As in tacit, the relay option name must be checked against the pinned Trystero version.

### 6.1 Pairing code
- The code is 10 random bytes (80 bits) in Crockford base32, giving 16 characters shown as `XXXX-XXXX-XXXX-XXXX`.
- Parsing ignores case, hyphens and spaces, and maps `O` to `0` and `I` and `L` to `1`.
- From the code `C`, HKDF derives: the pairing room ID (`mindfullog/v1/pair-room`), the pairing room password (`mindfullog/v1/pair-pw`), `Kmac` (`mindfullog/v1/pair-mac`) and `Kenc` (`mindfullog/v1/pair-enc`).

### 6.2 Pairing protocol

Below, E is the existing node, which must be unlocked, and N is the new node, which has a vault but no account.

1. On E, the user chooses **Add device**. E creates `C`, shows it with a 5-minute countdown, and joins the pairing room.
2. On N, the user types `C` and a device name. N joins the pairing room.
3. When they connect, each side reads both DTLS fingerprints from the SDP of its `RTCPeerConnection` (`a=fingerprint`). Each side builds `transcript = sort([fpE, fpN]).join('|')` and sends `{ role, nonce, mac: HMAC(Kmac, role|nonce|transcript) }`.
4. E checks N's MAC, and N checks E's MAC. On any failure, E destroys `C`, leaves the room and shows "Pairing failed: start again". A pairing code is never reused. A wrong code derives a different pairing room, so the attempt never reaches E: N fails with "No device found with this code" if no peer joins within 30 seconds, and E keeps the code until it is used, fails, or expires. This is accepted: with 80 bits a guess cannot succeed, and only a peer that reaches E's room can test a code.
5. N sends its device record: name, deviceId and signing public key.
6. E sends `AES-GCM(Kenc, { accountKey, epoch, oldKeys })`. Encrypting the message under `Kenc` adds protection beyond DTLS.
7. E adds N's device record to the account. Both nodes leave the pairing room and join the sync room. A full digest sync follows (§7.4).
8. E accepts only the first peer that connects. Any other peer is ignored and causes the code to be destroyed.

### 6.3 Device list
- The **Devices** page shows each device record: name, added date, last time synced with this node, and whether it is revoked. The user can rename a device.
- Device records sync like any other record. The device list is the union of the device records.

### 6.4 Key rotation
1. The user chooses **Rotate key**. Remove device (§6.5) also runs it automatically.
2. The node creates `AK'` at `epoch + 1`, and moves `AK` to `oldKeys`.
3. The node sends a rotate command `{ epoch', AK', revoked: [deviceId] }` to every connected peer whose device record is not revoked. The command is signed with this node's device key, and peers check the signature against the device list.
4. Each node then switches to the new sync room. Nodes that were offline cannot follow and must pair again.
5. The UI lists the devices that did not receive the new key.

### 6.5 Remove device and remote wipe
1. **Remove device** sets `revokedAt` on the device record.
2. If the target node is connected, the node sends it a signed `wipe` command in the current room.
3. Then it runs key rotation (§6.4), which does not send the new key to the target.
4. Old-room listener: every node keeps joining the sync rooms of all epochs in `oldKeys`. When a peer connects there:
   - If the peer's deviceId is revoked, the node sends a signed `wipe`.
   - Otherwise, it sends `rotated`. The peer shows "This account's key was rotated. Pair again to continue." It keeps its data, and pairing again merges that data.
5. On a valid `wipe` aimed at its own deviceId, a node deletes the IndexedDB database, the service worker caches and localStorage, then shows "This device was removed from the account."
6. The UI states: "Remote wipe is best effort. It only works if the removed device opens Mindful Log while one of your other devices is online."

## 7. Records and sync

See [ADR 0004](adr/0004-block-model-and-signifiers.md). Every line the user writes is a **block** on a **page**. What kind of block it is (task, event, note, ...) is worked out from its text, not stored as a type. Only a few things are not blocks: page records, routine checks and device records.

### 7.1 Record envelope

```js
{
  id,       // ULID, or a deterministic ID (§7.2)
  type,     // 'block' | 'page' | 'routine-check' | 'device' | 'favourite'
  hlc,      // '<wallMs 13 digits>-<counter 4 digits>-<deviceId>'
  base,     // hlc of the version this edit started from; null when created
  deleted,  // true for a tombstone; data is then {}
  data      // fields that depend on the type
}
```

### 7.2 Record types

| Type | Data | ID |
|---|---|---|
| `page` | `{ title, kind: 'journal'|'month'|'future'|'named', createdAt }` | `page:` + the normalised title (lower case, whitespace collapsed) |
| `block` | `{ pageId, parentId, order, text, createdAt, stateAt?, dateOverride?, conflictOf?, timer? }` | ULID |
| `routine-check` | `{ blockId, date }` | `routine-check:<blockId>:<date>` |
| `device` | `{ deviceId, name, pubkey, addedAt, revokedAt? }` | `device:<deviceId>` |
| `favourite` | `{ pageId, at }` | `favourite:<pageId>` |

- **Kinds of page**:

  | Kind | Title |
  |---|---|
  | journal | `YYYY-MM-DD` |
  | month | `YYYY-MM` |
  | future | `future/YYYY` |
  | named | anything else; `/` separates namespaces, e.g. `reading/books` |

  A page record is created implicitly, the first time a block is written to the page or the page is linked to.
- Two devices that create the same page title get the same ID, so they converge without duplicates.
- **Favourites**: starring a page writes a `favourite` record; unstarring writes a tombstone, and starring again revives the same ID. It is not a page field, so starring does not change the page's HLC or its place in the recent list. Starring a page with no page record creates both in one write.
- **Renaming** a named page: a new page record is created, every block is moved to it, every `[[old]]` and `#old` in all block text is rewritten, and the old page becomes a tombstone.
- **`order`** is a fractional index string among siblings. `parentId` is `null` for top-level blocks.
- **`text`** is the only source of truth for the block's kind, state, date, recurrence, links and markers (§8.2). It can contain newlines (Shift-Enter).
- **`dateOverride`**: set when the user corrects or removes a parsed date through the date chip. It is the ISO value, or `false` to mean "no date". It is cleared when the date phrase in the text changes.
- **`stateAt`**: the time of the last change of signifier, e.g. when the task was done or migrated.
- **`timer`**: present only on a running timer block (§8.9).
- **Page properties** (`key:: value`) are lines in the page's first top-level block (§8.11). They are not separate fields.
- Removed compared with the first draft: every typed content record (task, journal-line, note, collection, goal, event, appointment, routine, habit, habit-entry, contact, inbox). All of them are blocks or pages now.

### 7.3 Merge rule

Applying a version `R` when the local version `L` exists:

1. If `R.hlc == L.hlc`, do nothing.
2. If `R.hlc > L.hlc`, keep `R`. Otherwise keep `L`.
3. **Concurrent** means `R.base != L.hlc` and `L.base != R.hlc`.
4. Create a **conflict block** when all of the following hold:
   - the edits are concurrent;
   - the type is `block`;
   - neither version is deleted;
   - the two texts still differ once the leading signifier is stripped from each.

   The conflict block is built like this:
   - It is a sibling placed straight after the winner. Its ID is `conflict:` + base32(SHA-256(`id|loserHlc`))[0..26], so every node creates the same block.
   - Its text is the loser's text, and `conflictOf` is set to the original ID. The UI shows a "conflict" badge on it.
   - It gets a new HLC.
5. In every other case, plain LWW applies. That covers state-only changes (toggling a signifier), moves and indents, and edits where one side is a tombstone.

**Tree repair** happens when the outline is built, is deterministic, and is never written back:
- A block whose parent is missing or deleted is shown at the root of its page.
- If moves made on different devices create a cycle, the block in the cycle with the lowest HLC is shown at the root.

On receive, the node's HLC moves forward (standard HLC receive).

### 7.4 Sync protocol

Trystero actions on the sync room:

| Action | Payload | When |
|---|---|---|
| `hello` | `{ deviceId, epoch, digest: {id: hlc} }` | On peer join |
| `want` | `[id]` | After comparing digests: IDs where the peer's HLC is higher or the record is missing locally |
| `recs` | `[record]` (plaintext envelope; DTLS protects it in transit) | In reply to `want`, and for every local write as a live broadcast |
| `rotate` / `wipe` / `rotated` | signed commands | §6 |

Trystero splits large payloads into chunks. Records are sent in batches of 200. There are about 20 000 records at most in practice, so the digest is about 1 MB at worst. That is acceptable, and it can be compressed with fflate if needed.

All records sync to every peer. Nodes forward records, so a third node receives everything through any node it meets.

Tombstones are kept indefinitely.

Each node stores the last time it synced with every peer device. The top bar shows "Synced with <device> <relative time>", or "Not synced yet".

### 7.5 Tabs
- The tab holding the Web Lock `mindfullog-sync` is the sync leader. It runs Trystero, pairing and the old-room listeners.
- Every tab writes to IndexedDB, then posts `{ ids }` on the BroadcastChannel `mindfullog`. The leader sends those records to peers, and the other tabs reload them.
- When the leader tab closes, the lock passes to another tab.

## 8. Features

The UI is built around **one screen**: today's journal page, which is always open. Every entry is made by typing a block with a **signifier** or a `/` action, in the Bullet Journal "rapid logging" style. The other screens are views for browsing, and every one of them is editable with the same block editor ([ADR 0004](adr/0004-block-model-and-signifiers.md)). Behaviour that is not described here is copied from the `~/diary` CONTEXT.md. Timestamps use the browser's local time.

### 8.1 Screens and navigation

| Screen | Contents |
|---|---|
| **Journal** (home) | Today's page with its header (§8.10). Earlier days load as you scroll down. |
| **Page** | Any page: named, month, future or a past journal day. Shows the page's blocks, then "Linked references" (blocks on other pages that link here, each with its nested children, §8.7), then "Scheduled here" (§8.4). A namespace page lists its child pages. The header has a star button that adds or removes the page from favourites (§8.7). |
| **Pages** | Every page, most recently changed first, with a search field. A **Favourites** section sits at the top: starred pages sorted by title (`localeCompare`, numeric, case-insensitive), so dates sort chronologically and namespaces group. A favourite is not repeated in the list below. The section is hidden when it is empty and while a search query is typed; search shows one flat list with a star marker on favourites. |
| **Tasks** | Every open task block (`.`), from any page, grouped as overdue, today, upcoming and undated. Filters by `@context` and `+project`. Each task can be edited in place, and shows its nested children (§8.5). |
| **Calendar** | Day, week and month views of event blocks, recurring blocks and routines. |
| **Future Log** | One year: 12 month sections plus "this year, no month". Shows blocks typed on `future/YYYY` and references to blocks scheduled with `<` from other pages. Editable. |
| **Habits** | The dashboard (§8.8), plus links to the habit definition pages. |
| **Settings** | Node settings, Devices (§6), Data (export and import, vCard import and export), Notifications, Keyboard (§8.15). |
| **Help** | How to use every feature, with examples (§8.16). |

- **Cmd-K palette**: searches page titles, block text and `/` actions. Typing a title that does not exist offers "Create page". It replaces a separate Search screen.
- **Share target**: the manifest declares a GET `share_target` (`title`, `text`, `url`) at the start URL, so the installed PWA shows in Android's share sheet. The shared text (text, then the URL unless the text has it; a bare URL with a title becomes `[title](url)`) opens the palette over Pages with only pages and "Create page" offered. Choosing one appends the text as the page's last top-level block, as one undo step, and opens the page on it. The query is dropped from the URL once read; a locked vault keeps it until unlock. Escape discards it.
- **Keyboard shortcuts**: `g·` goes to a screen, `n·` starts a new entry, `p·` acts on the open page, `?` shows every shortcut (§8.15).
- **Desktop**: a slim sidebar with the screens.
- **Phone**:
  - a bottom bar: Journal, Tasks, Calendar, Future, More (Habits, Settings);
  - a palette icon in the top bar;
  - a **symbol toolbar** above the keyboard: `.` `o` `-` `<` `x` `!` `=` `[[` `/`, indent and outdent.
- There is no inbox. Untyped blocks on today's page serve as the capture buffer (§8.10).
- The pomodoro and meditation timers run inline, with full screen available (§8.9).

### 8.2 Block grammar

A block's first line is parsed as:

```
line    := [ '*' ' ' ] [ sig ' ' ] [ 'every' ' ' recur ' ' ] [ date ' ' ] [ time ' ' ] rest
sig     := '-' | '.' | 'x' | '>' | '<' | '~' | 'o' | '!' | '='
```

| Signifier | Shown as | Meaning |
|---|---|---|
| none, or `-` | `–` | note / journal line. A leading `- ` forces a note, so `- o well` is a note. |
| `.` | `•` | open task |
| `x` | `×` | done task |
| `>` | `›` | migrated |
| `<` | `‹` | scheduled into the future log. A date is required. |
| `~` | struck through | cancelled |
| `o` | `○` | event. If it has a date, it shows on that date. If it has no date, it is an event on the page's day. |
| `!` | `!` | idea / inspiration |
| `=` | `=` | habit entry (§8.8) |
| `*` before a signifier | `★` | priority |

- **A signifier counts** only when it is the first character of the line and is followed by a space.
- **`/` aliases** do the same job and are offered by `/` autocomplete. Each one rewrites the prefix of the block:

  | Alias | Signifier |
  |---|---|
  | `/note` | `-` |
  | `/task` | `.` |
  | `/done` | `x` |
  | `/migrate` | `>` |
  | `/schedule` | `<` |
  | `/cancel` | `~` |
  | `/event` | `o` |
  | `/idea` | `!` |
  | `/priority` | `*` |

- **Date**: a date counts only right after the signifier or after `every …`. It is parsed by `dates.js`:
  - chrono-node (vendored, English, `forwardDate: true`), plus these formats that chrono does not parse: `YYYY`, `YYYY-MM`, `YYYY Mon`, `YYYY Mon DD`, `+Nd`, `+Nw`.
  - A match counts only if it starts at the first character of the date position.
  - The resolved date is shown as a **chip**. Clicking the chip lets the user correct the date or remove it, which sets `dateOverride`.
  - A date can be a full day, a month (`2027-03`, `2027 Mar`) or a year.
- **Time**: `HH:MM` after the date, or straight after `o`.
- **Recurrence**: `every` followed by one of:
  - `Nd` or `Nw`
  - `day HH:MM` (a **routine**)
  - `month DD`
  - `year MM-DD`

  Examples:
  - `. every 2w weekly review`
  - `o every month 14 rent`
  - `o every year 03-14 anniversary`
  - `o every day 07:00 walk`
- **Markers** inside `rest`:
  - `[[page]]` and `#tag` are page links. `#tag` is the same as `[[tag]]`.
  - `@context` and `+project` are plain markers, used as filters on the Tasks screen.
- **Rendered and raw text**: blocks that do not have focus are rendered with glyphs, chips, links and sanitised markdown. The block that has focus shows its raw text.

### 8.3 Editor

- One autosizing `<textarea>` for the block that has focus, and rendered `<div>`s for every other block. No rich-text library and no `contenteditable`. This is the same approach as Logseq.
- Keys:

  | Key | Action |
  |---|---|
  | Enter | New sibling block below. If the current block is a task, the new block starts with `. `. On a block that holds only its signifier, Enter removes the signifier instead. |
  | Shift-Enter | Newline inside the block |
  | Tab / Shift-Tab | Indent / outdent |
  | Cmd-Enter | Toggle `.` ↔ `x` |
  | Alt-↑ / Alt-↓ | Move the block among its siblings |
  | Backspace on an empty block | Delete it and focus the previous block |
  | Cmd-Z / Shift-Cmd-Z | Undo / redo |

- A drag handle moves a block to a new position or a new parent.
- Deleting a block deletes all of its children.
- **Undo**: an in-memory stack per session, cleared on reload. It covers text, moves, indents and deletes. An undo is written as a new version of the block, so it syncs like any other edit.
- **Autocomplete** works the way Logseq's does. A single mechanism in `editor.js`:
  - **Trigger**: on each `input` event, the text before the caret (`value.slice(0, selectionStart)`) is checked for a trigger, which puts the editor into a mode:

    | Trigger | Mode | Matches |
    |---|---|---|
    | `[[` | page search | Page titles. The closing `]]` is inserted automatically, with the caret between the brackets. |
    | `#` after a space or at the start of the line | page search | Page titles. Completes to `#title`, or to `#[[title with spaces]]`. |
    | `/` after a space or at the start of the line | actions | Actions and signifier aliases |
    | `=` signifier followed by a space | habits | Habit names |

  - **Query**: the text between the trigger and the caret, fuzzy-matched (MiniSearch prefix + fuzzy) and ranked by recent use. Page search always ends with "Create page '<query>'".
  - **Placing the popup**: `textarea-caret` gives the caret's coordinates relative to the textarea, and the popup is positioned there. On phones it is placed above the symbol toolbar.
  - **Keys while the popup is open**: ↑/↓ select, Enter or Tab accepts, Esc closes. Enter and Tab do not create or indent a block while the popup is open.
  - **Accepting**: `setRangeText(completion, triggerStart, caret, 'end')` replaces the trigger and the query, and the caret goes after the inserted text (after `]]` for links). The change is pushed onto the undo stack as one step.
  - **Closing**: Esc, or moving the caret out of the trigger range, or deleting the trigger.
- Nesting depth has no limit.

### 8.4 Dates, scheduling and recurrence

- A block with a date **stays on the page where it was typed**. It also appears, and can be edited in place, in:
  - "Scheduled here" on the page of the target day, month or `future/YYYY`;
  - the Calendar (events, and tasks, `<` blocks and ideas dated on a day);
  - the Future Log (`<` blocks, and any block dated in a later month or year);
  - the Tasks screen, grouped by due date (tasks).
- **Recurring task** (`. every …`):
  - Completing it sets `x` on this occurrence and creates a new sibling block with the same text, set to `.`.
  - The date of the new block is the next occurrence after the old one.
  - Open descendant tasks are copied into the new occurrence as open tasks.
- **Recurring events** are expanded for display only. They are never copied.
- **Routines** (`o every day HH:MM`) show on the Calendar day view and in today's header as a checklist. A tick creates a `routine-check` record for that date, which syncs.

### 8.5 Tasks and completion

- Completing a parent task while it has open descendants **is allowed**. This replaces diary ADR 0009. A toast then reads "N open sub-tasks: [Complete them too] [Undo]".
- **Migration** (`>`): copies the block, with its open descendants, as a new `.` block on today's page, and sets the original to `>`.
- **Scheduling** (`<`): sets the signifier, and the date chip opens straight away so a date can be picked.

- **Nested children on the Tasks screen**: a task with nested blocks shows a toggle `▸ N`, `N` being the number of its descendants. The subtree is collapsed by default. Expanding it shows the children read-only, in outline order, each with its glyph, of every kind (notes, events, sub-tasks, done items). Inside an expanded subtree the source page's fold state applies. The toggle belongs to the view and lasts for the session only. Grouping (overdue, today, upcoming, undated) and the marker filter use only the top-level task.
- **Duplicate sub-task**: an open sub-task keeps its own top-level item and is also shown under its parent. The two are listed on purpose.
- **Open on its page**: each child has a link (`↗`) that opens it on its own page (§8.1 block anchor). Editing happens there, not in the view.

### 8.6 Daily and monthly migration

- **Open from earlier**:
  - Shown at the top of today's page when it is not empty.
  - Lists every `.` block on earlier journal pages.
  - Each task can be migrated (`>`), scheduled (`<`) or cancelled (`~`). There is also "Migrate all".
  - It replaces the inbox triage of the old app.
  - It also lists untyped blocks from the last 7 days, with buttons to turn each into a task or keep it as a note, which dismisses it.
- **Monthly goals**:
  - `/goal text` adds a `.` block to the current month page `YYYY-MM`.
  - On the first visit of a new month, the month page shows the same panel for last month's open goals.
  - Future-log blocks dated in the new month are listed under "Scheduled here".

### 8.7 Pages, collections and notes

- Notes and collections are now the same thing: **named pages**. Namespaces replace collection folders, and a namespace page lists its children.
- **Link audit** (palette action `/audit`) lists:
  - orphan pages (no links in or out);
  - links to pages that have no blocks;
  - pairs of pages that share 2 or more `#tags` but do not link each other.
- **Favourites**: any page, of any kind, can be starred with the header star, the palette command `/favourite` (page screen only; the label reads "Add to favourites" or "Remove from favourites") or `p s` (§8.15). Favourites show in the Pages screen (§8.1). Renaming a page moves its favourite to the new title. Export and import carry favourites (§9). A favourite whose page is missing is hidden, and shows again if the page arrives.
- **Children under linked references**: a linking block is listed with its nested children, in outline order with their glyphs, read-only. The subtree follows the source page's fold state, and its fold arrows write that same state (kept per device, not synced). A child does not inherit its parent's link: it is a reference only through the parent's subtree.
- **Reference dedupe**: a linking block whose ancestor links the same page is not listed separately, as it is already inside the ancestor's subtree. Only the topmost linking block of a chain is listed. (The Tasks screen differs: a sub-task is listed twice, §8.5.)
- **Block anchor**: the route `<page or journal href>?block=<id>` opens the page that holds the block (a past journal day opens in the Journal feed), unfolds the block's folded ancestors, scrolls to it and puts the caret in it. An unknown or deleted id opens the page without focusing anything. Back returns to where the click came from.
- `/move <page>` moves the block and its children to the end of that page. Otherwise a block that links a page stays where it is, and appears under that page's linked references.

### 8.8 Habits

- **A habit** is a named page `habits/<name>`. `<name>` has no spaces (`cold-shower`, not `cold shower`). Its first block holds the properties:
  - `type:: boolean | quantified`
  - `params:: weight kg, reps` (name and unit, separated by commas)
  - `goal:: 8`
  - `chart:: volume` (optional)

  Further blocks on the page cover identity, cues, small steps and stacks.
- **A habit entry** is a block `= <habit> [value]`:
  - `= read` is a boolean entry.
  - `= water 250` gives the value to the first param.
  - `= workout 60x10` gives the values to the params in order, separated by `x`.
  - A name that matches no habit page is shown with a warning and a "Create habit" button.
- `/habit` autocompletes habit names and inserts `= <habit> `.
- **Dashboard**: carried over from the old app.
  - One chart for each selected habit, with day, week and month scales.
  - Averages count missing days as 0.
  - A goal is drawn as a reference line.
  - Volume is Σ of the product of the param values.
  - Streaks are shown.
- **Today's header** shows boolean habits with no entry today as one row of chips. A tap inserts `= <habit>` on today's page.

### 8.9 Pomodoro and meditation

- `/pomo [minutes] [intention]` and `/med [minutes]` turn the current block into a **timer block**.
- **Timer state** is stored and synced as:
  `timer: { kind, startedAt, durationMs, pausedAt?, pausedMs, phase, cycle }`
  - The countdown is always calculated from these timestamps, never by counting ticks.
  - Any device can pause, resume or stop the timer.
  - The timer survives a reload.
- **At most one** pomodoro and one meditation run per account. Starting a second one asks first, then stops the first.
- The timer block shows a live countdown and its controls. A **full screen** button opens an overlay with Wake Lock. Closing it goes back to the inline block, and you can keep writing other blocks while a timer runs.
- **Pomodoro**:
  - Cycles focus, break, and a long break every 4th cycle. Durations and auto-start are node settings.
  - At the end of a focus phase, the timer block asks the user to confirm or edit the intention. On confirmation, two sibling blocks are inserted above it:
    - `Pomodoro: <intention>`
    - `= pomodoro 1`
  - Skipping or abandoning a focus phase writes nothing.
  - Stopping the timer deletes the timer block.
- **Meditation**:
  - On completion, without asking, the timer block becomes `Meditation`, and a sibling `= meditate <minutes>` is added after it.

### 8.10 Today's page

The header sits above today's blocks. Sections are shown only when they are not empty:

1. **Open from earlier** (§8.6)
2. **Scheduled here**: blocks dated today
3. **Routines** checklist
4. **Habit chips** (§8.8)

**Start day** runs on the first open of the day:
- creates the page record for today;
- offers month migration if a new month has started;
- focuses an empty block at the end of today's page.

Blocks show their `createdAt` time (`HH:MM`) in the gutter. The time is not part of the text.

### 8.11 Properties and contacts

- **Properties** are `key:: value` lines in a page's first block. They are rendered as a small table.
- `/contact <name>` creates the page `contacts/<name>` with the template `phone::`, `email::`, `address::`, `maps::` and `notes::`. A contact must have a name and at least one of `phone` or `email`. A warning badge shows when it doesn't.
- **vCard import** (Settings → Data):
  - Each vCard becomes or updates a contact page.
  - A vCard matches an existing contact on name and email.
  - On a match, only properties that are blank are filled in.
- **vCard export**: all contact pages are written to one multi-vCard `.vcf` file.

### 8.12 Notifications

- Opt-in, using the local Notification API. Permission is requested only when the user turns notifications on in Settings.
- Notifications fire when:
  - a timer phase ends;
  - the app opens or comes to the foreground, with a summary of tasks due today and events in the next hour;
  - a timed event is about to start, if the app is running: a set number of minutes before its start time (Settings, "Notify before events", 0 to 1440, default 10). All-day events do not notify.
- The Settings page says: "Phones only notify while Mindful Log is open. There are no background push notifications."

### 8.13 Review and palette actions

| Action | Result |
|---|---|
| `/review week`, `/review month` | An overlay with tasks completed, journal days that have blocks, habit completion and streaks, the top 10 `#tags`, `@contexts` and `+projects`, pages created, and blocks migrated. No text synthesis. |
| `/audit` | Link audit (§8.7) |
| `/favourite` | Stars or unstars the open page; offered only on the Page screen (§8.7) |
| `/goal`, `/pomo`, `/med`, `/habit`, `/contact`, `/move` | As above |

### 8.14 Search

- A MiniSearch index over page titles and block text. It is built in memory after unlock and updated on every write.
- The Cmd-K palette uses it.
- Clicking a page link or a marker opens the page or a filtered Tasks view.

### 8.15 Keyboard shortcuts

Key sequences with a leader, as in `~/diary` (`ui/static/shortcuts.js`): pressing a root shows an overlay of the next keys, and the next key runs the action. There are two roots everywhere, and a third, `p·` (Page), on the Page screen only.

| Go `g·` | Screen | New `n·` | Entry |
|---|---|---|---|
| `g j` | Journal | `n t` | task `. ` |
| `g d` | Today (Journal, scrolled to today) | `n p` | priority task `* . ` |
| `g t` | Tasks | `n e` | event `o ` |
| `g p` | Pages | `n n` | note `- ` |
| `g c` | Calendar | `n i` | idea `! ` |
| `g f` | Future | `n h` | habit entry `= ` |
| `g h` | Habits | `n s` | scheduled `< ` (the date is typed as a phrase, §8.4) |
| `g s` | Settings | `n f` | pomodoro: `/pomo ` with completion open (§8.9) |
| `g /` | Help (§8.16) | `n m` | meditation: `/med ` with completion open |

- **Page `p·`**: `p s` stars or unstars the open page. The branch resolves, and shows in the next-key overlay, only on the Page screen (not the Journal feed, which has no single open page); on other screens `p` does nothing.
- **New entry**: opens today's Journal, appends an empty block at the end of today's page with the signifier typed, and puts the caret after it.
- **`?`**: an overlay with every shortcut, grouped as Go, New, Page, Editor and Global. Editor lists the existing editor keys (`Cmd/Ctrl+Enter`, `Tab`/`Shift+Tab`, `Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z`, `Alt+↑/↓`); Global lists `?` and `Cmd/Ctrl+K`. Each row links to its Help section.
- **Bare keys** (`g`, `n`, `?`) are always on and are ignored while focus is in an input, textarea, select or contenteditable.
- **In-editor leader**: a modifier that starts a sequence while the caret is in a block. Chosen in Settings → Keyboard and kept per device in `localStorage` (cleared by key rotation, §6.5, which falls back to the default):

  | Option | Sequence |
  |---|---|
  | `Alt+g` / `Alt+n` / `Alt+p` (default) | `Alt+n` `t`, `Alt+p` `s` (page screen only); matched on `event.code`, so Option on macOS works |
  | `Ctrl+;` | `Ctrl+;` `n` `t`, `Ctrl+;` `p` `s` |
  | `Ctrl+d` (as `~/diary`) | `Ctrl+d` `n` `t`, `Ctrl+d` `p` `s`; replaces forward delete (macOS) and bookmark (Windows, Linux) inside blocks |
  | Off | `Esc` leaves the block, then the bare keys |

  The default is `Alt+g/n` only if Option+N on macOS leaves no dead-key `˜` in the textarea (checked by an e2e test); otherwise the default is `Ctrl+;`.
- **Behaviour kept from `~/diary`**: the overlay shows as soon as a root is pressed; a sequence times out after 4 seconds; `Esc` or a click cancels; an unknown key cancels silently.
- **Disabled** while the vault is locked or another overlay is open (palette, review, audit, timer full screen, date editor).
- **One registry** (`src/shortcuts.js`) feeds the `?` overlay, the Help shortcut table, and the sidebar tooltips (`title="Calendar (g c)"`). All of them show the chosen in-editor leader.
- **Touch devices**: no `?` overlay. The Help page's shortcut table is the reference.
- **Not in scope**: other user-defined bindings, shortcut commands in the Cmd-K palette.

### 8.16 Help

- An in-app screen at `#/help`, with a sidebar item. It is static content in the app, so it works offline.
- A sticky table of contents. Each section has a deep link `#/help/<section>`, which the `?` overlay and other screens link to.
- Each section has 1–3 examples, shown as the typed text next to how it renders (glyph, chip). There is no live sandbox.
- The content follows this spec and [GLOSSARY.md](GLOSSARY.md). A feature change that alters behaviour described in Help updates Help in the same change.

| Section | Covers |
|---|---|
| `getting-started` | Vault and passphrase, pairing a device |
| `signifiers` | `- . x > < ~ o ! = *` and their `/` aliases |
| `slash-commands` | `/task` … `/idea`, `/pomo`, `/med`, `/date`, `/future`, `/move`, `/habit`, `/contact`, `/review`, `/audit` |
| `dates` | Dates, scheduling, recurrence (`every …`), routines |
| `tasks` | Tasks screen, `@context` and `+project` filters, completing parents |
| `pages` | Pages, namespaces, `[[links]]`, `#tags`, linked references |
| `future-calendar-habits` | Future Log, Calendar, Habits and stats |
| `timers` | Pomodoro and meditation |
| `migration` | Open from earlier, migration, review and audit |
| `sync` | Sync, devices, export and import |
| `shortcuts` | The full shortcut table (§8.15) |

## 9. Export and import

### 9.1 Export tree

```
manifest.json                     { "format": 1, "exportedAt", "device", "counts": {kind: n} }
journal/<YYYY>/<YYYY-MM-DD>.md
months/<YYYY-MM>.md
future/<YYYY>.md
pages/<namespace>/<slug>.md       named pages; the namespace becomes directories
meta/routine-checks/<YYYY-MM>.json
meta/devices.json
```

**Page files**:
- Frontmatter: `title`, `id`, `hlc`, `base`, `kind`, `createdAt`, each value written as JSON.
- Then the blocks as an outline:
  - `- ` per block, indented 2 spaces per level.
  - Continuation lines of a multi-line block are indented 2 more spaces.
  - Each block's first line ends with an HTML comment holding the rest of the envelope, as JSON with sorted keys, e.g.
    `<!-- mfl {"base":…,"createdAt":…,"hlc":…,"id":…,"order":…} -->`

Example:

```markdown
---
title: 2026-12-09
id: page:2026-12-09
hlc: 1765260000000-0000-a1b2…
base: null
kind: journal
---
- . fri pay tax #finance <!-- mfl {"createdAt":"…","hlc":"…","id":"01J…","order":"a0"} -->
  - . collect form 16 <!-- mfl {…} -->
- Pomodoro: write spec <!-- mfl {…} -->
- = pomodoro 1 <!-- mfl {…} -->
```

**Rules**:
- Blocks appear in `order` within each parent.
- Tombstones are not exported, so a removed record shows up as a git deletion.
- A journal, month or future page that has no live blocks is not exported. A named page is always exported.
- Renaming a named page shows up as a git rename.
- `meta/*.json` files use sorted keys, 2-space indentation and a trailing newline.
- The zip is named `mindfullog-export-<YYYY-MM-DD-HHMM>.zip`. Its top-level entries are the tree itself, with no wrapping folder.

### 9.2 Import export
- On a fresh node with an unlocked vault and no account, a new account is created at epoch 0, then every record is imported with its original HLC and base.
- On an existing node, records are merged using §7.3, then spread by normal sync.
- The import is checked first: `manifest.format == 1`, every page parses, and every block line has a valid `mfl` comment. If anything fails, nothing is written and the UI lists the failures.
- Markdown files written by hand, with no `mfl` comments, are out of scope for v1.

### 9.3 `mindfullog-commit` CLI

`cli/mindfullog-commit` is a bash script with dependencies `unzip`, `rsync` and `git`.

```
mindfullog-commit <export.zip> [--repo <path>] [--no-push]
  --repo   defaults to $MINDFULLOG_DATA_REPO
```

1. Fail if the repo path is not a git work tree, or if `git status --porcelain` is not empty.
2. Unzip into a temporary directory. Fail unless `manifest.json` exists with `"format": 1`.
3. Run `rsync -a --delete <tmp>/ <repo>/data/`. This mirrors the export, so deleted records are removed.
4. Run `git add --force data` (forced, so a global gitignore that matches `data` cannot hide the export). If nothing is staged, print "No changes" and exit 0.
5. Commit with the message `export: <device> <exportedAt>`, both values read from the manifest.
6. Push to the upstream of the current branch, unless `--no-push` was given.
7. Remove the temporary directory on exit.

## 10. PWA and offline
- `manifest.webmanifest` and `sw.js` cache the app shell. Data is in IndexedDB, so the app works fully offline.
- The service worker cache name includes the app version. A new version takes over on the next load, after a "New version available, reload" prompt.

## 11. Security notes for implementers
- No `innerHTML` with unsanitised content. Markdown goes through `marked`, then DOMPurify, then is inserted with Alpine `x-html`.
- Content-Security-Policy: **deferred** (U21). v1 uses the standard Alpine build, which compiles directive expressions with `new Function` and so cannot run under `script-src 'self'`. There is no CSP meta tag for now. The target policy, if it is added later, is `default-src 'self'; connect-src 'self' wss:; img-src 'self' data: blob:; style-src 'self'; script-src 'self'`, which needs the Alpine CSP build and templates rewritten to its expression subset. Until then DOMPurify is the only barrier between rendered text and script execution, so its configuration must also strip Alpine attributes (`x-*`, `@*`, `:*`) once markdown rendering lands (slice 02).
- The DEK, the account key and device secrets are never written to localStorage, logs or exports.
- Secret comparisons (MACs) use `crypto.subtle.verify`, not `===`.

## 12. Testing
- `node --test` covers the pure modules, including at least:
  - HLC ordering and receive
  - every branch of the merge rule, including deterministic conflict-copy IDs
  - block grammar and date parsing, including the custom formats, the leading `- ` that forces a note, and overrides
  - recurrence, completing recurring tasks, migrating and scheduling
  - outline operations and tree repair (orphans, cycles)
  - views (open from earlier, scheduled here, future log)
  - habit-entry parsing and the timer state machine
  - export-tree round trip (records → outline markdown → records)
  - pairing-code parse and format
  - key derivation and wrap/unwrap vectors
  - vCard round trip
- Playwright end-to-end tests (dev dependency, run locally with `npm run e2e`) automate each slice's single-node demo ([slices.md](slices.md)).
- Manual checklist (`docs/manual-tests.md`), using two browser profiles and one phone:
  - pairing succeeds
  - wrong code
  - expired code
  - offline edits on both nodes, then reconnect
  - concurrent edit of the same block, then a conflict block
  - a timer started on one device, paused on another
  - phone symbol toolbar and keys
  - remove a device while it is online (wipe) and while it is offline (wipe on next open)
  - rotation with a third node offline
  - session expiry
  - export, then CLI commit, then import on a fresh profile

## 13. Open items
- Check the Trystero relay option name and the `RTCPeerConnection` access (`getPeers()`) against the pinned version.
- CSP (§11): deferred by U21. Revisit before the phone slice (17), or earlier if any untrusted content source (vCard import, pasted HTML) proves risky.
- chrono-node can misread words at the start of text (`. march planning`). The chip and the override are the remedy; keep an eye on how often it happens.
- If digest size becomes a problem, replace the full digest with buckets of digests keyed by ID prefix.

## 14. Decision log (design session 2026-12-08)

| # | Decision |
|---|---|
| Q1 | Live WebRTC only. Relays only carry signaling. |
| Q2–Q4 | No username or account passphrase. A random account key, given to new nodes only through pairing. |
| Q5 | Port every non-LLM feature. The `/do*` skills become in-app actions. The `/do` skills stay with the old app. |
| Q6 | Structured records. No backward compatibility with the diary file format. Revised by the UI session: every line is a block. |
| Q7, Q26 | tacit stack, in a fresh repo. |
| Q8 | Desktop and phone (PWA). |
| Q9 | 80-bit pairing code, single use, 5-minute lifetime. |
| Q10, Q16, Q17 | A required local passphrase per node. A session lasts until logout or the idle timeout (setting, default 7 days). |
| Q11 | Per-record LWW with HLC. Conflict copies for notes and collections. Revised: conflict blocks (§7.3). |
| Q12 | No migration from `~/diary`. |
| Q13, Q23 | Export is a plaintext zip. Revised: one outline markdown file per page (§9.1). |
| Q14, Q21, Q25 | `mindfullog-commit` mirrors into `data/` of a private data repo and pushes by default. |
| Q15, Q18 | Device removal, key rotation, and a best-effort remote wipe. |
| Q19 | Non-LLM versions of the actions (§8.13). |
| Q20 | Import export creates a new account or merges. |
| Q22 | Sync only while nodes are online at the same time. Fully functional offline. "Last synced" indicator. |
| Q28 | Local notifications only. No server push. |

### UI redesign session (2026-12-09)

| # | Decision |
|---|---|
| U1 | Block model: every line is a block on a page. Kind comes from the text ([ADR 0004](adr/0004-block-model-and-signifiers.md)). |
| U2 | BuJo signifiers plus `/` actions. Every signifier has a `/` alias. |
| U3 | Screens: Journal (home), Page, Tasks, Calendar, Future Log, Habits, Settings, plus the Cmd-K palette. |
| U4 | No inbox. Untyped blocks on today's page are the capture buffer. |
| U5 | chrono-node plus the custom formats `YYYY Mon DD` and `YYYY Mon`. A date counts only right after the signifier. It is shown as a chip that can be overridden, and the resolved ISO date is kept. |
| U6 | Timers run inline as blocks, with an optional full screen. State is stored on the block and synced. At most one of each kind. |
| U7 | Future Log is editable. |
| U8 | Pages: journal, month, future, and named (notes and collections merged, with namespaces). |
| U9 | Unlimited nesting. A parent can be completed while it has open descendants, with a toast offering "Complete them too" or Undo. This replaces diary ADR 0009. |
| U10 | Dated blocks stay where they were typed and appear as references elsewhere. |
| U11 | `every` recurrence grammar. Routines are `o every day HH:MM`. |
| U12 | "Open from earlier" panel for daily and monthly migration. |
| U13 | Habit entries are `=` blocks. Habit definitions are pages under `habits/`. |
| U14 | `key:: value` properties. Contacts are pages under `contacts/`. `/contact`. |
| U15 | Export is one outline markdown file per page, with an `mfl` comment per block. |
| U16 | Editor: a plain textarea per focused block, with no library and no dictation (for now). |
| U17 | `[[page]]` links only, with no `((block))` references and no query language in v1. `/move` is available. |
| U18 | `#tag` is a page link. `@context` and `+project` are markers. |
| U19 | Concurrent text edits produce a sibling conflict block. Everything else is LWW. |
| U20 | Editor stays a textarea (not `contenteditable`). Logseq-style trigger autocomplete for `[[`, `#`, `/` and `=`, with popups placed by the vendored `textarea-caret` (MIT). |
| U21 | Standard Alpine build, no CSP meta tag for v1 (2026-12-09). Chosen for template freedom and porting from tacit; accepted that a DOMPurify gap becomes script execution. Mitigation: DOMPurify strips Alpine attributes. |

### Shortcuts and help session (2026-12-11)

| # | Decision |
|---|---|
| K1 | Reuse the `~/diary` leader-key mechanism, with two roots: `g·` go and `n·` new (§8.15). |
| K2 | A new entry is appended to the end of today's Journal with its signifier typed and the caret placed. |
| K3 | Shortcut entries for task, priority task, event, note, idea, habit entry, scheduled, pomodoro and meditation. Timers prefill `/pomo ` or `/med `; scheduled prefills `< ` and the date is typed. |
| K4 | `?` opens the full overlay, which also lists the editor keys. Hidden on touch devices. |
| K5 | The in-editor leader is a per-device setting: `Alt+g/n` (default, after the macOS dead-key check), `Ctrl+;`, `Ctrl+d` (as `~/diary`), or Off. No other rebinding. |
| K6 | Keep the `~/diary` overlay, 4-second timeout and cancel behaviour. Disabled while locked or under another overlay. |
| K7 | One shortcut registry feeds the overlay, the Help table and the sidebar tooltips. No palette commands. |
| K8 | Help is an in-app `#/help` screen with a table of contents, deep links and static examples. |
