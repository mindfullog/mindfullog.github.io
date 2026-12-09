import Alpine from '../vendor/alpine.esm.js';
import { registerServiceWorker } from './pwa.js';
import { journalApp } from './app.js';
import { journalFeed } from './feed.js';
import { toastHost } from './toast.js';
import { shell } from './shell.js';
import { tasksScreen } from './tasks.js';
import { settingsScreen } from './export.js';

Alpine.data('journalApp', journalApp);
Alpine.data('toastHost', toastHost);
Alpine.data('journalFeed', journalFeed);
Alpine.data('shell', shell);
Alpine.data('tasksScreen', tasksScreen);
Alpine.data('settingsScreen', settingsScreen);

window.Alpine = Alpine;
Alpine.start();

registerServiceWorker();
