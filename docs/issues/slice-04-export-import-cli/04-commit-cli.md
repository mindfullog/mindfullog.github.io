# 04 — mindfullog-commit CLI

Type: AFK
**Status:** DONE

## Parent

Slice 04 README. Reference: SPEC §9.3.

## What to build

`cli/mindfullog-commit <export.zip> [--repo <path>] [--no-push]`, a bash script (unzip, rsync, git) that mirrors an export into `<repo>/data/` and commits it as `export: <device> <exportedAt>`, exactly per §9.3.

## Acceptance criteria

- [x] Refuses a path that is not a git work tree, and a dirty repo.
- [x] Refuses a zip without `manifest.json` `"format": 1`.
- [x] Prints "No changes" and exits 0 when nothing changed.
- [x] Deleted records are removed from `data/` (rsync `--delete`).
- [x] A `node --test` test runs the script against temp repos.

## Blocked by

None - can start immediately.
