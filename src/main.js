import Alpine from '../vendor/alpine.esm.js';
import { registerServiceWorker } from './pwa.js';
import { journalApp } from './app.js';
import { journalFeed } from './feed.js';

Alpine.data('journalApp', journalApp);
Alpine.data('journalFeed', journalFeed);

window.Alpine = Alpine;
Alpine.start();

registerServiceWorker();
