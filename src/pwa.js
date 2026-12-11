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
            if (navigator.serviceWorker.controller && !document.querySelector('[data-testid="startup-error"]')) showUpdateBanner(worker);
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

// Activates the newest service worker and reloads into it; a plain reload when there is none to wait for.
async function updateNow() {
    const registration = await navigator.serviceWorker?.getRegistration();
    await registration?.update().catch(() => {});
    const worker = registration?.waiting ?? registration?.installing;
    if (!worker) return location.reload();
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    const activate = () => worker.state === 'installed' && worker.postMessage('skipWaiting');
    worker.addEventListener('statechange', activate);
    activate();
}

// Replaces the page when startup fails. A VersionError means this tab runs code older than the database: cached files
// from a previous version while another load already upgraded the schema.
export function showStartupError(error) {
    const stale = error?.name === 'VersionError';
    const panel = document.createElement('div');
    panel.setAttribute('role', 'alert');
    panel.dataset.testid = 'startup-error';
    panel.style.cssText = 'max-width:28rem;margin:15vh auto;padding:24px 16px;display:flex;flex-direction:column;gap:12px;align-items:flex-start;font:14px var(--font-sans)';

    const heading = document.createElement('h1');
    heading.style.cssText = 'font-size:18px;font-weight:700;margin:0';
    heading.textContent = stale ? 'Update needed' : 'Mindfullog could not start';
    const text = document.createElement('p');
    text.style.margin = '0';
    text.textContent = stale
        ? 'This tab is running an older version of Mindfullog than your data. Your data is safe. Update to continue.'
        : `Something went wrong while opening your data (${error?.message ?? error}). Your data is unchanged. Try reloading.`;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.testid = 'startup-error-action';
    button.textContent = stale ? 'Update' : 'Reload';
    button.style.cssText = 'padding:6px 14px;border:1px solid currentColor;border-radius:var(--r-ctl);background:transparent;color:inherit;font:inherit;cursor:pointer';
    button.addEventListener('click', () => {
        button.disabled = true;
        if (stale) updateNow();
        else location.reload();
    });

    panel.append(heading, text, button);
    document.body.replaceChildren(panel);
}
