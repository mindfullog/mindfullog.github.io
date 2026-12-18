const VERSION = 'fb97d1f6b489';
const CACHE = `mindfullog-${VERSION}`;

// Every file the app loads. tests/precache.test.js fails if a file under src/, vendor/ or icons/ is missing here.
const PRECACHE = [
    'index.html',
    'manifest.webmanifest',
    'icons/icon-192.png',
    'icons/icon-512.png',
    'icons/icon-maskable-512.png',
    'src/account.js',
    'src/app.js',
    'src/appearance.js',
    'src/block-editor.js',
    'src/calendar.js',
    'src/commands.js',
    'src/crypto.js',
    'src/dates.js',
    'src/devices.js',
    'src/dtls.js',
    'src/days.js',
    'src/drag.js',
    'src/editor.js',
    'src/export-tree.js',
    'src/export.js',
    'src/feed.js',
    'src/habit-dashboard.js',
    'src/habit-stats.js',
    'src/habits-screen.js',
    'src/habits.js',
    'src/help.js',
    'src/hlc.js',
    'src/last-synced.js',
    'src/main.js',
    'src/markdown.js',
    'src/markers.js',
    'src/notifications.js',
    'src/notify.js',
    'src/earlier.js',
    'src/folds.js',
    'src/merge.js',
    'src/migrate.js',
    'src/recurrence.js',
    'src/rotation.js',
    'src/outline.js',
    'src/page.js',
    'src/pairing-code.js',
    'src/pairing.js',
    'src/properties.js',
    'src/palette.js',
    'src/phone.js',
    'src/pwa.js',
    'src/records.js',
    'src/audit-overlay.js',
    'src/audit.js',
    'src/rename.js',
    'src/favourites.js',
    'src/pages.js',
    'src/review-overlay.js',
    'src/review.js',
    'src/route.js',
    'src/routines.js',
    'src/scheduled.js',
    'src/search.js',
    'src/session.js',
    'src/shell.js',
    'src/shortcuts.js',
    'src/signifiers.js',
    'src/store.js',
    'src/sync.js',
    'src/synced-indicator.js',
    'src/tasks.js',
    'src/timer-blocks.js',
    'src/timers.js',
    'src/toast.js',
    'src/undo.js',
    'src/views.js',
    'src/vault.js',
    'vendor/alpine.esm.js',
    'vendor/chart.umd.min.js',
    'vendor/chrono.esm.js',
    'vendor/fflate.esm.js',
    'vendor/fullcalendar.global.min.js',
    'vendor/marked.esm.js',
    'vendor/minisearch.esm.js',
    'vendor/nostr-tools.js',
    'vendor/purify.esm.js',
    'vendor/textarea-caret.esm.js',
    'vendor/tailwind.css',
    'vendor/trystero-nostr.js',
];

const url = path => new URL(path, self.registration.scope).href;

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE).then(cache => cache.addAll(PRECACHE.map(path => new Request(url(path), { cache: 'reload' })))),
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))),
    );
});

self.addEventListener('fetch', event => {
    const { request } = event;
    if (request.method !== 'GET') return;
    if (request.mode === 'navigate') {
        event.respondWith(caches.match(url('index.html'), { cacheName: CACHE }).then(hit => hit || fetch(request)));
        return;
    }
    if (PRECACHE.some(path => url(path) === request.url)) {
        event.respondWith(caches.match(request, { cacheName: CACHE }).then(hit => hit || fetch(request)));
    }
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true })
            .then(windows => (windows[0] ? windows[0].focus() : self.clients.openWindow(url('./')))),
    );
});

self.addEventListener('message', event => {
    if (event.data === 'skipWaiting') self.skipWaiting();
});
