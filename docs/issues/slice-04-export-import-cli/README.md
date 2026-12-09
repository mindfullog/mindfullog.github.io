# Slice 04 — Export, import and CLI

Back up to git, and restore without losing anything. Spec: [slices.md §04](../../slices.md#04--export-import-and-cli), [SPEC.md](../../SPEC.md) §7.3, §9.

## Issues

- 01-export-tree
- 02-settings-and-export (needs 01)
- 03-import (needs 01, 02)
- 04-commit-cli
- 05-e2e-demo (needs 01–04)
- 06-deploy-and-verify (needs 05)

## Depends on slices

- 03 Signifiers and tasks

## Demo (acceptance test)

1. Write a nested outline over two days, export it, and unzip it. The files are readable outlines.
2. Run `mindfullog-commit export.zip --repo <tmp clone> --no-push`. One commit is created. Delete a block, export again, run the CLI again. The git diff shows only that line removed.
3. Import the zip into a fresh browser profile. Every page and block is identical, including order and nesting.
4. Import a corrupted zip. An error list is shown, and nothing is written.
5. Run the CLI on a dirty repo. It refuses.

Automated by issue 05. Run on the deployed site by issue 06.
