// ===================================================
// ファイル名: RealtimeContext.jsx
// 概要: 更新の検知 (Cloudflare版: ポーリング)
//       GET /api/sync を定期的に呼び、リソースごとのバージョン番号が
//       変わったら、そのリソースを使うフックに読み直しを依頼する。
//       変更がなければサーバーは 304 を返す。タブが非表示の間は停止。
//       間隔は VITE_POLL_INTERVAL_MS (既定 30000ms)。ゲストは VITE_GUEST_POLL_INTERVAL_MS (既定 120000ms)。
//       Workers 無料枠 (1日10万リクエスト) に直結するので下げすぎ注意。
// ===================================================
import { createContext, useCallback, useContext, useEffect, useRef } from "react";
import apiClient from "../api/apiClient";
import { useAuth } from "../../modules/auth/useAuth";

const RealtimeContext = createContext(null);

const POLL_INTERVAL_MS = Math.max(5000, Number(import.meta.env.VITE_POLL_INTERVAL_MS) || 30000);
// QR guest sessions can stay open 24/7, so they poll less often. Display sessions keep the normal pace.
const GUEST_POLL_INTERVAL_MS = Math.max(
    POLL_INTERVAL_MS,
    Number(import.meta.env.VITE_GUEST_POLL_INTERVAL_MS) || 120000,
);

export function RealtimeProvider({ children }) {
    const listeners = useRef(new Set()); // { resource, callback }
    const state = useRef({ etag: null, seen: null, timer: null, busy: false });
    const { user } = useAuth();
    const intervalMs = useRef(POLL_INTERVAL_MS);
    intervalMs.current = user?.kind === "guest" ? GUEST_POLL_INTERVAL_MS : POLL_INTERVAL_MS;

    const poll = useCallback(async () => {
        const s = state.current;
        clearTimeout(s.timer);
        if (s.busy || listeners.current.size === 0) return;

        if (document.visibilityState !== "hidden" && localStorage.getItem("co-efficient-token")) {
            s.busy = true;
            const controller = new AbortController();
            s.controller = controller;
            try {
                const response = await apiClient.get("/sync", {
                    signal: controller.signal,
                    headers: s.etag ? { "If-None-Match": s.etag } : undefined,
                    validateStatus: (status) => status === 200 || status === 304,
                });
                if (controller.signal.aborted) return;
                if (response.status === 200) {
                    s.etag = response.headers.etag ?? null;
                    const { versions = {}, parent = {} } = response.data;
                    const next = {};
                    for (const key of Object.keys({ ...versions, ...parent })) {
                        next[key] = `${versions[key] ?? 0}|${parent[key] ?? 0}`;
                    }
                    // The first answer is only the starting point: the hooks have just loaded.
                    if (s.seen) {
                        listeners.current.forEach(({ resource, callback }) => {
                            if (next[resource] !== s.seen[resource]) callback();
                        });
                    }
                    s.seen = next;
                }
            } catch (error) {
                if (controller.signal.aborted) return;
                console.warn("[sync] Poll failed:", error.message);
            } finally {
                if (s.controller === controller) s.busy = false;
            }
        }

        clearTimeout(s.timer);
        if (listeners.current.size > 0) s.timer = setTimeout(poll, intervalMs.current);
    }, []);

    useEffect(() => {
        const catchUp = () => {
            if (document.visibilityState !== "hidden") poll();
        };
        document.addEventListener("visibilitychange", catchUp);
        window.addEventListener("online", catchUp);
        const s = state.current;
        return () => {
            document.removeEventListener("visibilitychange", catchUp);
            window.removeEventListener("online", catchUp);
            s.controller?.abort();
            s.busy = false;
            clearTimeout(s.timer);
        };
    }, [poll]);

    const subscribe = useCallback(
        (resource, callback) => {
            const entry = { resource, callback };
            listeners.current.add(entry);
            if (listeners.current.size === 1) state.current.timer = setTimeout(poll, 0);

            return () => {
                listeners.current.delete(entry);
                if (listeners.current.size === 0) {
                    clearTimeout(state.current.timer);
                    // Whoever subscribes next (maybe another user) starts fresh.
                    state.current.controller?.abort();
                    state.current.busy = false;
                    state.current.etag = null;
                    state.current.seen = null;
                }
            };
        },
        [poll],
    );

    return <RealtimeContext.Provider value={subscribe}>{children}</RealtimeContext.Provider>;
}

/** Calls `callback` when the server reports that `resource` changed. */
export function useSync(resource, callback, enabled = true) {
    const subscribe = useContext(RealtimeContext);
    if (!subscribe) throw new Error("useSync must be used within a RealtimeProvider");

    const latest = useRef(callback);
    latest.current = callback;

    useEffect(() => {
        if (!enabled) return undefined;
        return subscribe(resource, () => latest.current());
    }, [subscribe, resource, enabled]);
}
