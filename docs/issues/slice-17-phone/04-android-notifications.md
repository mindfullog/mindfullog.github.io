# 04 — Android notifications

Type: AFK
**Status:** TODO

## Parent

Slice 17 README.

## What to build

Android Chrome throws on `new Notification()`, so notifications raised by timers, the open summary and event alerts never show there. Raise them through the service worker registration (`showNotification`) when one is active, and fall back to the constructor otherwise. Tapping a notification focuses the open app.

## Acceptance criteria

- [ ] With an active service worker, notifications go through `registration.showNotification` with the same title, body and tag.
- [ ] Without one, the constructor is used, as before.
- [ ] A notification click focuses an open app window, or opens the app.

## Blocked by

None - can start immediately.
