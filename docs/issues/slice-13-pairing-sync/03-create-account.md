# 03 — Create account

Type: AFK
**Status:** DONE

## Parent

Slice 13 README. Reference: SPEC §4.3, §6, §9.2.

## What to build

After the vault is open, a node with no account shows **Create account** or **Pair with a device** (pairing arrives in 07) or **Import an export**. Create account makes a random 256-bit account key at epoch 0, a device signing key, and this node's `device` record (name typed by the user), and stores the `account` store values encrypted with the DEK. Importing an export on a node with no account creates a new account first (§9.2). Reset node removes the account too.

## Acceptance criteria

- [x] A fresh node: set a passphrase, then Create account, then the app opens; reload keeps the app open.
- [x] The account key never appears in plaintext in IndexedDB, localStorage or the export.
- [x] The device record exists and syncs like any other record.
- [x] Import on a node without an account creates an account; the records keep their HLC and base.

## Blocked by

- 01
