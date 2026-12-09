function showUpdateBanner(worker) {
    const banner = document.createElement('div');
    banner.setAttribute('role', 'status');
    banner.dataset.testid = 'update-banner';
    banner.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:50;display:flex;gap:12px;align-items:center;justify-content:center;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:rgb(var(--c-accent));color:rgb(var(--c-accent-ink));font:14px var(--font-sans)';

    const text = document.createElement('span');
    text.textContent = 'New version available';

    const reload = document.createElement('button');
    reload.type = 'button';
    reload.textContent = 'Reload';
    reload.style.cssText = 'padding:6px 14px;border:1px solid currentColor;border-radius:var(--r-ctl);background:transparent;color:inherit;font:inherit;cursor:pointer';
    reload.addEventListener('click', () => {
        reload.disabled = true;
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
        worker.postMessage('skipWaiting');
    });

    banner.append(text, reload);
    document.body.append(banner);
}

export function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('sw.js').then(registration => {
        // Without a controller this is the first install, so there is no old version to replace.
        const offer = worker => {
            if (navigator.serviceWorker.controller) showUpdateBanner(worker);
        };
        if (registration.waiting) offer(registration.waiting);
        registration.addEventListener('updatefound', () => {
            const worker = registration.installing;
            worker.addEventListener('statechange', () => {
                if (worker.state === 'installed') offer(worker);
            });
        });
    });
}
