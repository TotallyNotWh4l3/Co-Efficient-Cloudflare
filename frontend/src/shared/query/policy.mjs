const minute = 60000;
export function accessIdentity(user) {
    return JSON.stringify([user?.kind, user?.id ?? user?._id, user?.networkId,
        user?.role, user?.permissions, user?.permissionVersion, user?.accessVersion]);
}
export function resourceKey(scope, resource, ...args) {
    return ["modules", scope.generation, scope.network, resource, ...args];
}
export const retention = resource => ["schedule", "announcements"].includes(resource) ? 10 * minute : 30 * minute;

export function nextDue(resource, from) {
    if (resource === "weather") {
        const slot = 15 * minute;
        return (Math.floor((from - 2 * minute) / slot) + 1) * slot + 2 * minute;
    }
    if (resource === "schedule") {
        const midnight = new Date(from);
        midnight.setHours(24, 0, 0, 0);
        return Math.min(from + 5 * minute, midnight.getTime());
    }
    return from + (resource === "announcements" ? 5 : 30) * minute;
}

export function retryAfter(error, now = Date.now()) {
    const raw = error?.response?.headers?.["retry-after"];
    if (raw == null) return 0;
    const ms = Number.isFinite(Number(raw)) ? Number(raw) * 1000 : Date.parse(raw) - now;
    return Number.isFinite(ms) ? Math.max(0, ms) : 0;
}
export function retry(count, error) {
    const status = error?.response?.status;
    if (count >= 2 || error?.code === "ERR_CANCELED" || error?.name === "AbortError") return false;
    if (status === 429) return retryAfter(error) <= 60000;
    return status === 408 || status >= 500 || (!status && Boolean(error?.isAxiosError));
}
export function retryDelay(count, error) {
    return Math.max(retryAfter(error), (count ? 5000 : 2000) * (.9 + Math.random() * .2));
}
export function permittedData(result) {
    return [401, 403, 404, 410].includes(result.error?.response?.status) ? undefined : result.data;
}
