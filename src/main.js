import Alpine from '../vendor/alpine.esm.js';
import { registerServiceWorker } from './pwa.js';

Alpine.data('mindfullogApp', () => ({
    name: 'Mindfullog',
}));

window.Alpine = Alpine;
Alpine.start();

registerServiceWorker();
