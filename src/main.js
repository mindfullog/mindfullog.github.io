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

window.Alpine = Alpine;
Alpine.start();

allRecords().then(buildSearch, () => {});
registerServiceWorker();
