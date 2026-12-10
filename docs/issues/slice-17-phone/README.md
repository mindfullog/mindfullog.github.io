# Slice 17 — Phone

The Android phone works as a capture device and a second node. Spec: [slices.md §17](../../slices.md#17--phone), SPEC §4.3, §8.1, §8.12, §10.

## Issues

- 01-symbol-toolbar (independent)
- 02-install-prompt (independent)
- 03-persistent-storage (independent)
- 04-android-notifications (independent)
- 05-e2e-demo (needs 01–04)
- 06-deploy-and-verify (needs 05)

## Decisions

- Android only (Chrome). iPhone is not supported; iOS specifics are out of scope.
- The keyboard is handled with `interactive-widget=resizes-content` in the viewport meta, so fixed elements at the bottom sit above the keyboard.
- The symbol toolbar shows only on the phone layout (bottom bar), while a block is being edited. It sits on top of the bottom bar, which stays usable.
- Android Chrome refuses `new Notification()`; when the constructor throws, notifications go through the service worker registration (`showNotification`).
- Navigation items and the main buttons get Heroicons outline icons, the same set as `~/diary`, from one SVG sprite in `index.html`.
- The Settings wording about phone notifications already shipped in slice 16.

## Depends on slices

- 13 Pairing and sync

## Demo (acceptance test)

Manual, Android phone and desktop:

1. Install the PWA on an Android phone, and pair it with the desktop.
2. Capture `. call bank` using the toolbar. It syncs to the desktop while both apps are open.
3. Use it in airplane mode: the app works, and the change syncs when the phone is back online.
4. Indent and outdent using the toolbar buttons.

The single-node parts (toolbar, indent, offline) are automated at a 390px viewport by issue 05. The rest is in `docs/manual-tests.md`. Run on the deployed site by issue 06.
