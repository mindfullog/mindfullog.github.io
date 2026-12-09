import Alpine from '../vendor/alpine.esm.js';

Alpine.data('mindfullogApp', () => ({
    name: 'Mindfullog',
}));

window.Alpine = Alpine;
Alpine.start();
