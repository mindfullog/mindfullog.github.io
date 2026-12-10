# Mindful Log — Glossary

Mindful Log is a local-first, serverless browser app for a personal bullet journal and second brain, used through one Logseq-style block screen. Copies of it on several devices sync peer-to-peer. Terms below are canonical: use them consistently in the spec, ADRs, issues and code.

## Devices and accounts

**Node**:
One installed copy of the app in one browser profile on one device, with its own local database.
_Avoid_: Client, instance, peer (when the stored copy is meant)

**Peer**:
Another node that is connected to this one over WebRTC at this moment.
_Avoid_: Node (when the live connection is meant)

**Account**:
The set of nodes that hold the same account key. One account belongs to one person. There is no username.
_Avoid_: User, profile

**Account key**:
32 random bytes created by the first node of an account. It is the only shared secret. The sync room ID and room password are derived from it. It never leaves a node except during pairing or rotation.
_Avoid_: Master key, shared secret, password

**Epoch**:
An integer that starts at 0 and goes up by one on each key rotation. It is mixed into every derivation from the account key.

**Sync room**:
The Trystero room that all nodes of an account join for the current epoch.
_Avoid_: Channel

**Pairing**:
The one-time flow that adds a new node to an account. An existing node shows a pairing code, the user types it into the new node, and the existing node sends the account key.
_Avoid_: Login, registration, linking

**Pairing code**:
16 Crockford base32 characters (80 bits), shown as `XXXX-XXXX-XXXX-XXXX`. Single use, valid for 5 minutes, and destroyed after the first attempt whether it succeeds or fails.
_Avoid_: OTP, PIN, token

**Device record**:
A synced record that describes one node: name, device ID, signing public key, added and revoked times. The set of device records is the **device list**.

**Revocation**:
Marking a device record as revoked and then rotating the account key, so the revoked node can no longer join the sync room.

**Key rotation**:
Making a new account key at epoch + 1 and handing it to every non-revoked peer that is online at that moment. Nodes that are offline then must pair again.

**Old-room listener**:
After a rotation, every node also stays in the sync room of each earlier epoch it knew. There it tells any node that shows up that the key has changed, and sends a remote wipe to revoked nodes.

**Remote wipe**:
A best-effort order, delivered through the old-room listener or the current room, telling a revoked node to delete all of its local data. It only takes effect if the revoked node runs the app unmodified and connects while another node is online.

## Local security

**Local passphrase**:
A passphrase that every node requires, chosen separately per node and never synced. It unlocks that node's data key.
_Avoid_: Password, passkey, PIN

**Data key (DEK)**:
A random AES-GCM-256 key per node. It encrypts every record and the stored account key at rest.

**Key-encryption key (KEK)**:
The key derived from the local passphrase with PBKDF2. It wraps the DEK.

**Session**:
The period during which a node's DEK is held as a non-extractable WebCrypto key in IndexedDB, so the app opens without the passphrase. A session ends at logout or when the idle timeout expires.

**Locked**:
The state of a node with no session. The data is on disk but cannot be read until the local passphrase is entered.

**Reset node**:
Deleting all local data on this node. This is the only remedy for a forgotten local passphrase. The data comes back by pairing again.

## Data and sync

**Record**:
The unit of storage and sync: a block, a page, a routine check or a device record. It has an `id`, a `type`, an `hlc`, a `base`, a `deleted` flag and type-specific `data`.
_Avoid_: Document, file, entry (on its own), item

**HLC (hybrid logical clock)**:
A timestamp `<wall ms>-<counter>-<device ID>` that sorts as text and never ties between devices. A higher HLC wins.

**Base**:
The HLC of the version that an edit started from. Sync uses it to tell a sequential edit from a concurrent one.

**Tombstone**:
A record with `deleted: true` and its data emptied. It is kept indefinitely so that deletions reach nodes that were offline.

**Last-writer-wins (LWW)**:
The merge rule: of two versions of a record, the one with the higher HLC is kept.

**Concurrent edit**:
Two versions of a record where neither was edited from the other: the incoming version's base is not the local HLC, and the local version's base is not the incoming HLC.

**Conflict block**:
A sibling block holding the losing text of a concurrent edit to the same block, with a badge. Its ID is computed from the original ID and the losing HLC, so every node creates the same block.
_Avoid_: Conflict copy (that was the earlier, page-level design)

**Digest**:
The map from record ID to HLC that two peers exchange when they connect, to work out which records each one is missing.

**Sync leader**:
The one browser tab per node, chosen with Web Locks, that joins Trystero rooms. Other tabs write to IndexedDB and tell the leader through a BroadcastChannel.

## Content

**Block**:
One line, or one multi-line paragraph, on a page. It has a parent, an order and text, and can nest without limit. Everything the user writes is a block.
_Avoid_: Entry, item, bullet, line (in code)

**Page**:
A named container of blocks. There are four kinds: journal (`YYYY-MM-DD`), month (`YYYY-MM`), future (`future/YYYY`) and named. A page is created implicitly when it is first used.

**Named page**:
Any page that is not a journal, month or future page. Notes and collections from the old app are both named pages.
_Avoid_: Note, collection, document

**Namespace**:
The `/`-separated prefix of a named page's title (`reading/books`). A namespace page lists its children automatically.
_Avoid_: Folder

**Signifier**:
The BuJo symbol at the start of a block that says what the block is: `-` note, `.` task, `x` done, `>` migrated, `<` scheduled, `~` cancelled, `o` event, `!` idea, `=` habit entry, and `*` for priority. Every signifier also has a `/` alias.
_Avoid_: Prefix, bullet type

**Kind**:
What a block is, worked out from its signifier: note, task, event, idea or habit entry. It is never stored.
_Avoid_: Type (type is the record type)

**Action**:
A `/` command typed in a block that does something: `/pomo`, `/med`, `/goal`, `/habit`, `/contact`, `/move`, `/review`, `/audit`.
_Avoid_: Command (in UI text)

**Task**:
A block whose signifier is `.`, `x`, `>`, `<` or `~`. It can be completed while it has open descendants.

**Event**:
A block whose signifier is `o`. It can have a date and a time.

**Date chip**:
How a parsed date is shown on a block. Clicking it corrects or removes the date, which sets the block's date override.

**Scheduled here**:
The section on a page that shows blocks from other pages dated for that page's day, month or year.

**Linked references**:
The section on a page that shows blocks from other pages that link to it with `[[page]]` or `#page`.

**Open from earlier**:
The panel on today's page, or on a new month's page, that lists open tasks from earlier pages so they can be migrated, scheduled or cancelled.
_Avoid_: Inbox, triage

**Migrate**:
Copying an open task, with its open descendants, to today's page, and marking the original `>`.

**Recurring block**:
A block containing `every …`. A recurring task creates its next occurrence when completed. A recurring event is expanded for display only.

**Routine**:
A recurring event `o every day HH:MM`. Ticking it off for a date creates a **routine check** record.
_Avoid_: Daily task

**Habit**:
A named page `habits/<name>` whose first block holds properties (`type`, `params`, `goal`).

**Habit entry**:
A block `= <habit> [value]`, such as `= water 250` or `= workout 60x10`.

**Timer block**:
A block running a pomodoro or meditation timer. Its state is computed from the timestamps on the block, synced, and shown inline or full screen.

**Property**:
A `key:: value` line in a page's first block.

**Contact**:
A named page `contacts/<name>` with `phone`, `email`, `address`, `maps` and `notes` properties.

**Marker**:
`@context` or `+project` in a block's text. `#tag` is not a marker: it is a page link.

**Palette**:
The Cmd-K overlay that searches pages, block text and actions, and creates pages.

## Export

**Export**:
A zip file, downloaded by the browser, containing the export tree and `manifest.json`.

**Export tree**:
A deterministic folder with one outline markdown file per page. Each block line carries an `mfl` comment holding its envelope. A `meta/` folder holds routine checks and devices.

**Data repo**:
A private git repo (e.g. `mindfullog-data`) that keeps the export tree under `data/`.

**`mindfullog-commit`**:
The bash CLI that mirrors an export zip into a local clone of the data repo, commits and pushes.

**Import export**:
Loading an export zip into a node. On a fresh node this creates a new account. On an existing node it merges with LWW.
