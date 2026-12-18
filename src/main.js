import Alpine from '../vendor/alpine.esm.js';
import { registerServiceWorker, showStartupError } from './pwa.js';
import { installToolbar, phoneSettings, requestPersist } from './phone.js';
import { journalApp } from './app.js';
import { journalFeed } from './feed.js';
import { toastHost } from './toast.js';
import { shell, onRoute } from './shell.js';
import { parseRoute } from './route.js';
import { tasksScreen } from './tasks.js';
import { settingsScreen } from './export.js';
import { pageScreen } from './page.js';
import { scheduledHere } from './scheduled.js';
import { earlierPanel } from './earlier.js';
import { routinesPanel } from './routines.js';
import { calendarScreen } from './calendar.js';
import { habitsScreen } from './habits-screen.js';
import { helpScreen } from './help.js';
import { pagesScreen } from './pages.js';
import { devicesScreen, rotatedNotice } from './devices.js';
import { listenForWipe } from './rotation.js';
import { palette, sharedText, shareOnStart } from './palette.js';
import { shortcuts, tooltipFor, readLeader, LEADERS, LEADER_KEY, isLeader } from './shortcuts.js';
import { reviewOverlay } from './review-overlay.js';
import { auditOverlay } from './audit-overlay.js';
import { allRecords, getFixed, getMeta, getDeviceId } from './store.js';
import { startNotifier } from './notify.js';
import { syncedIndicator } from './synced-indicator.js';
import { startTabs } from './sync.js';
import { accountScreen } from './account.js';
import { addDeviceScreen } from './pairing.js';
import { buildSearch } from './search.js';
import { displayDate, journalDate, selectedJournalDate, fullDateTooltip } from './dates.js';
import { status, vaultScreen, logOut, watchIdle } from './vault.js';

// First, so that a failed startup below still gets the next version.
registerServiceWorker();
listenForWipe();

Alpine.data('journalApp', journalApp);
Alpine.data('toastHost', toastHost);
Alpine.data('journalFeed', journalFeed);
Alpine.data('shell', shell);
Alpine.data('phoneSettings', phoneSettings);
Alpine.data('tasksScreen', tasksScreen);
Alpine.data('settingsScreen', settingsScreen);
Alpine.data('pageScreen', pageScreen);
Alpine.data('scheduledHere', scheduledHere);
Alpine.data('earlierPanel', earlierPanel);
Alpine.data('routinesPanel', routinesPanel);
Alpine.data('calendarScreen', calendarScreen);
Alpine.data('habitsScreen', habitsScreen);
Alpine.data('helpScreen', helpScreen);
Alpine.data('pagesScreen', pagesScreen);
Alpine.data('devicesScreen', devicesScreen);
Alpine.data('rotatedNotice', rotatedNotice);
Alpine.data('palette', palette);
Alpine.data('shortcuts', shortcuts);
Alpine.data('reviewOverlay', reviewOverlay);
Alpine.data('auditOverlay', auditOverlay);
// The in-editor leader is a per-device view preference (SPEC §8.15); a store so tooltips and overlays follow a change at once.
Alpine.store('shortcutLeader', {
    value: readLeader(),
    options: LEADERS,
    set(value) {
        if (!isLeader(value)) return;
        this.value = value;
        try {
            localStorage.setItem(LEADER_KEY, value);
        } catch {
            // Kept for this load only.
        }
    },
});
window.addEventListener('shortcut-leader-reset', () => { Alpine.store('shortcutLeader').value = readLeader(); });
Alpine.store('screen', { value: parseRoute(location.hash).screen });
onRoute(route => { Alpine.store('screen').value = route.screen; });
Alpine.magic('shortcutTitle', () => (label, hash) => tooltipFor(label, hash, Alpine.store('shortcutLeader').value));
Alpine.magic('displayDate', () => displayDate);
Alpine.magic('journalDate', () => journalDate);
Alpine.magic('selectedJournalDate', () => selectedJournalDate);
Alpine.magic('fullDateTooltip', () => fullDateTooltip);

Alpine.data('vaultScreen', vaultScreen);
Alpine.data('accountScreen', accountScreen);
Alpine.data('addDeviceScreen', addDeviceScreen);
Alpine.data('syncedIndicator', syncedIndicator);
Alpine.magic('logOut', () => logOut);

// A node without an open session shows only the vault screen: nothing else may try to read records (SPEC §5.2).
// An open node with no account shows only the account screen (SPEC §9.2).
let state;
try {
    state = await status();
} catch (error) {
    showStartupError(error);
    throw error;
}
const hasAccount = state === 'open' && Boolean(await getFixed('account'));
const shown = state !== 'open' ? 'vault' : hasAccount ? 'app' : 'account';
document.querySelectorAll('[data-vault-screen], [data-account-screen], [data-vault-gated]').forEach(element => {
    const screen = element.hasAttribute('data-vault-gated') ? 'app' : element.hasAttribute('data-account-screen') ? 'account' : 'vault';
    if (screen !== shown) element.remove();
});
document.querySelector('[data-vault-screen]')?.setAttribute('x-data', `vaultScreen('${state}')`);

// Text shared from another app arrives as the query of the start URL (manifest share_target). A locked vault keeps it in
// the URL until the unlock reloads into the app. It opens over Pages, where no editor takes focus from the palette.
const shared = shown === 'app' ? sharedText(new URLSearchParams(location.search)) : '';
if (shown === 'app' && location.search) history.replaceState(null, '', `${location.pathname}${shared ? '#/pages' : location.hash}`);
Alpine.store('screen').value = parseRoute(location.hash).screen;
shareOnStart(shared);

window.Alpine = Alpine;
Alpine.start();

if (shown === 'app') {
    allRecords().then(buildSearch, () => buildSearch([]));
    watchIdle();
    startNotifier();
    installToolbar();
    requestPersist();
    if (!await getMeta('rotated')) startTabs({ deviceId: await getDeviceId(), relays: (await getMeta('relays')) ?? [] });
}
