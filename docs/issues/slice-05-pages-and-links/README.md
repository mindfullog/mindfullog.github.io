# Slice 05 — Pages and links

Notes and collections as linked pages, found with Cmd-K. Spec: [slices.md §05](../../slices.md#05--pages-and-links), [SPEC.md](../../SPEC.md) §7.2, §8.1, §8.2 (markers), §8.3 (autocomplete), §8.7, §8.14.

## Issues

- 01-links-and-page-screen
- 02-namespace-children (needs 01)
- 03-search-and-link-autocomplete (needs 01)
- 04-rename-page (needs 01)
- 05-move-block (needs 03)
- 06-context-project-markers
- 07-cmd-k-palette (needs 03)
- 08-e2e-demo (needs 01–07)
- 09-deploy-and-verify (needs 08)

## Depends on slices

- 03 Signifiers and tasks

## Demo (acceptance test)

1. On today's page, type `Dune [[reading/books]]` using autocomplete and choose "Create page".
2. Open `reading/books`. Dune is listed under Linked references. Open `reading`, which lists `books`.
3. Type `#idea`, then open the `idea` page.
4. Rename `reading/books` to `reading/novels`. Today's block now shows `[[reading/novels]]`.
5. Cmd-K, type `dune`, and the block is found. Type a new name and create a page from the palette.
6. On the Tasks screen, filter by `@home`.
7. Use `/move reading/novels` on a block. It moves there.

Automated by issue 08. Run on the deployed site by issue 09.
