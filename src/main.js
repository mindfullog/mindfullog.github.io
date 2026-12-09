import Alpine from '../vendor/alpine.esm.js';
import { registerServiceWorker } from './pwa.js';
import { journalApp } from './app.js';
import { journalFeed } from './feed.js';
import { toastHost } from './toast.js';

Alpine.data('journalApp', journalApp);
Alpine.data('toastHost', toastHost);
Alpine.data('journalFeed', journalFeed);

window.Alpine = Alpine;
Alpine.start();

registerServiceWorker();
