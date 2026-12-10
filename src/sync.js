const APP_ID = 'mindfullog.github.io';

export function parseRelays(text) {
    return text.split('\n').map(line => line.trim()).filter(Boolean);
}

export function roomConfig(relays, password) {
    const config = { appId: APP_ID };
    if (password) config.password = password;
    if (relays.length) config.relayConfig = { urls: relays };
    return config;
}
