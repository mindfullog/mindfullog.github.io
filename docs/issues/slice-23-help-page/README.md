# Slice 23 — Help page

An in-app guide to every feature, with examples. Spec: [slices.md §23](../../slices.md#23--help-page), [SPEC §8.16](../../SPEC.md#816-help).

## Issues

- 01-help-screen
- 02-sections-writing (needs 01)
- 03-sections-views (needs 01)
- 04-sections-review-and-sync (needs 01)
- 05-overlay-links (needs 02–04)
- 06-content-review (needs 02–04) — HITL
- 07-e2e-demo (needs 05)
- 08-deploy-and-verify (needs 06, 07)

## Decision

Help is static HTML inside the app, served by the service worker like every other screen, so it works offline and always matches the deployed version. It is one screen with a sticky table of contents; `#/help/<section>` scrolls to a section, so a reload or a link from the `?` overlay lands in the right place. The shortcuts section is not written by hand: it renders from the slice 21 registry and shows the slice 22 leader. Examples show the typed text next to how it renders (glyph, chip), drawn with the app's own styles; there is no live editor in Help. Wording follows SPEC and GLOSSARY.md.

## Depends on slices

- 21 Keyboard shortcuts
- 22 In-editor shortcut leader (for the leader shown in the shortcuts section; Help works without it)

## Demo (acceptance test)

1. Press `g ?`. Help opens with the table of contents.
2. Click Timers in the table of contents. The URL is `#/help/timers` and the section is in view. Reload. It is still in view.
3. In the `?` overlay click `n e`. Help opens at Signifiers, where events are described.
4. Set the network to Offline in DevTools and reload. Help still opens.
5. Repeat 1–2 at 390px width, through the phone's navigation.

Automated by issue 07. Run on the deployed site by issue 08.
