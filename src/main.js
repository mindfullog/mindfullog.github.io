import Alpine from '../vendor/alpine.esm.js';
import { registerServiceWorker } from './pwa.js';
import { journalApp } from './app.js';
import { journalFeed } from './feed.js';
import { shell } from './shell.js';
import { tasksScreen } from './tasks.js';

Alpine.data('journalApp', journalApp);
Alpine.data('journalFeed', journalFeed);
Alpine.data('shell', shell);
Alpine.data('tasksScreen', tasksScreen);

window.Alpine = Alpine;
Alpine.start();

registerServiceWorker();
