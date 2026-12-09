import Alpine from '../vendor/alpine.esm.js';
import { registerServiceWorker } from './pwa.js';
import { journalApp } from './app.js';

Alpine.data('journalApp', journalApp);

window.Alpine = Alpine;
Alpine.start();

registerServiceWorker();
