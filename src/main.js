import Alpine from '../vendor/alpine.esm.js';
import { registerServiceWorker } from './pwa.js';
import { journalApp } from './app.js';
import { journalFeed } from './feed.js';
import { toastHost } from './toast.js';
import { shell } from './shell.js';
import { tasksScreen } from './tasks.js';
import { settingsScreen } from './export.js';
import { pageScreen } from './page.js';
import { scheduledHere } from './scheduled.js';
import { earlierPanel } from './earlier.js';
import { routinesPanel } from './routines.js';
import { calendarScreen } from './calendar.js';
import { habitsScreen } from './habits-screen.js';
import { palette } from './palette.js';
import { allRecords } from './store.js';
import { buildSearch } from './search.js';
import { displayDate } from './dates.js';
import { status, vaultScreen, logOut, watchIdle } from './vault.js';

Alpine.data('journalApp', journalApp);
Alpine.data('toastHost', toastHost);
Alpine.data('journalFeed', journalFeed);
Alpine.data('shell', shell);
Alpine.data('tasksScreen', tasksScreen);
Alpine.data('settingsScreen', settingsScreen);
Alpine.data('pageScreen', pageScreen);
Alpine.data('scheduledHere', scheduledHere);
Alpine.data('earlierPanel', earlierPanel);
Alpine.data('routinesPanel', routinesPanel);
Alpine.data('calendarScreen', calendarScreen);
Alpine.data('habitsScreen', habitsScreen);
Alpine.data('palette', palette);
Alpine.magic('displayDate', () => displayDate);

Alpine.data('vaultScreen', vaultScreen);
Alpine.magic('logOut', () => logOut);

// A node without an open session shows only the vault screen: nothing else may try to read records (SPEC §5.2).
const state = await status();
document.querySelectorAll(state === 'open' ? '[data-vault-screen]' : '[data-vault-gated]').forEach(element => element.remove());
document.querySelector('[data-vault-screen]')?.setAttribute('x-data', `vaultScreen('${state}')`);

window.Alpine = Alpine;
Alpine.start();

if (state === 'open') {
    allRecords().then(buildSearch, () => {});
    watchIdle();
}
registerServiceWorker();
