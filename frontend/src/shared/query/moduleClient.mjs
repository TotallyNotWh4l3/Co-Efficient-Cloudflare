import { QueryCache, QueryClient } from "@tanstack/react-query";
import { nextDue, resourceKey, retry, retryDelay, retryAfter } from "./policy.mjs";

let generation = 0;
export function createModuleClient(network) {
    const scope = { generation: ++generation, network: network ?? null };
    const queryCache = new QueryCache({
        onError(error, query) {
            // Purge revoked content even if a later retry fails with a transient error.
            if ([401, 403, 404, 410].includes(error?.response?.status) && query.state.data !== undefined) {
                query.setState({ data: undefined, dataUpdatedAt: 0 });
            }
        },
    });
    const client = new QueryClient({ queryCache, defaultOptions: {
        queries: { retry, retryDelay, refetchOnWindowFocus: false, refetchOnReconnect: false },
        mutations: { retry: false },
    } });
    client.moduleScope = scope;
    return client;
}

export async function refresh(client, resource, afterWrite = false) {
    const queryKey = resourceKey(client.moduleScope, resource);
    if (afterWrite) await client.cancelQueries({ queryKey });
    return client.invalidateQueries({ queryKey }, { cancelRefetch: afterWrite });
}

// One timer per client, independent of the number of components using a key.
export function watchRefresh(client, doc = document, win = window) {
    const cache = client.getQueryCache();
    let timer;
    let stopped = false;
    function deadline(q) {
        const { error, dataUpdatedAt, errorUpdatedAt, fetchStatus } = q.state;
        if (q.queryKey[0] !== "modules" || fetchStatus !== "idle" ||
            [400, 401, 403, 404, 410].includes(error?.response?.status)) return Infinity;
        const from = Math.max(dataUpdatedAt, errorUpdatedAt);
        if (!from) return Infinity;
        return Math.max(nextDue(q.queryKey[3], from), errorUpdatedAt + retryAfter(error, errorUpdatedAt));
    }
    function plan() {
        clearTimeout(timer);
        if (stopped || doc.hidden || !win.navigator.onLine) return;
        let first = Infinity;
        for (const q of cache.getAll()) {
            if (q.isActive()) first = Math.min(first, deadline(q));
        }
        if (Number.isFinite(first)) timer = setTimeout(run, Math.min(2147483647, Math.max(0, first - Date.now())));
    }
    function run() {
        if (stopped || doc.hidden || !win.navigator.onLine) return;
        const now = Date.now();
        void client.refetchQueries({ type: "active", predicate: q => deadline(q) <= now },
            { cancelRefetch: false });
        plan();
    }
    const unsubscribe = cache.subscribe(event => {
        if (event.type !== "observerOptionsUpdated" && event.type !== "observerResultsUpdated") plan();
    });
    doc.addEventListener("visibilitychange", plan);
    win.addEventListener("online", plan);
    win.addEventListener("offline", plan);
    plan();
    return () => {
        stopped = true;
        clearTimeout(timer);
        unsubscribe();
        doc.removeEventListener("visibilitychange", plan);
        win.removeEventListener("online", plan);
        win.removeEventListener("offline", plan);
    };
}
