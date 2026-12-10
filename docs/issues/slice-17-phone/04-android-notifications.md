# 04 — Android notifications

Type: AFK
**Status:** TODO

## Parent

Slice 17 README.

## What to build

Android Chrome throws on `new Notification()`, so notifications raised by timers, the open summary and event alerts never show there. Try the constructor first; when it throws, raise them through the service worker registration (`showNotification`). Tapping a notification focuses the open app.

## Acceptance criteria

- [ ] When the constructor throws, notifications go through `registration.showNotification` with the same title, body and tag.
- [ ] Where the constructor works (desktop), it is used, as before.
- [ ] A notification click focuses an open app window, or opens the app.

## Blocked by

None - can start immediately.
