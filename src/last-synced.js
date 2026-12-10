export function relativeTime(iso, now) {
    const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
    if (minutes < 1) return 'just now';
    const plural = (count, unit) => `${count} ${unit}${count === 1 ? '' : 's'} ago`;
    if (minutes < 60) return plural(minutes, 'minute');
    if (minutes < 1440) return plural(Math.floor(minutes / 60), 'hour');
    return plural(Math.floor(minutes / 1440), 'day');
}

// lastSynced maps peer deviceId to an ISO time; names maps deviceId to a device name.
export function syncedLabel(lastSynced, names, now) {
    const [deviceId, iso] = Object.entries(lastSynced ?? {}).sort((a, b) => Date.parse(b[1]) - Date.parse(a[1]))[0] ?? [];
    if (!deviceId) return 'Not synced yet';
    return `Synced with ${names[deviceId] ?? 'another device'} ${relativeTime(iso, now)}`;
}
