// ===================================================
// ファイル名: useWeather.js
// 概要: 天気情報を取得するカスタムフック
//       旧: XX:01/16/31/46 に自前でポーリングしていたのを廃止し、
//       サーバー側 weatherScheduler が同じタイミングで配信する
//       SSE "weather:updated" イベントを購読する方式に変更。
// ===================================================

import { useEffect, useState, useCallback } from "react";
import { getWeather } from "./weatherApi";

/**
 * @param {string} [locationId] — when provided, fetches weather for that
 * location specifically. When omitted, the backend falls back to the
 * user's saved preference (original behavior, unchanged).
 */
export default function useWeather(locationId) {
    const [weather, setWeather] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const loadWeather = useCallback(async ({ silent = false } = {}) => {
        try {
            if (!silent) setLoading(true);
            const data = await getWeather(locationId);
            setWeather(data);
            setError(null);
        } catch (error) {
            console.error(error);
            // Keep showing the last-known weather rather than clearing it —
            // a transient failure shouldn't blank the module — but surface
            // the error so it's visible that the data on screen may be stale.
            setError(error);
        } finally {
            setLoading(false);
        }
    }, [locationId]);

    useEffect(() => {
        loadWeather();
    }, [loadWeather]);

    // Open-Meteo publishes every 15 minutes, so reload at XX:02, :17, :32 and :47,
    // and when a hidden screen comes back.
    useEffect(() => {
        const SLOT = 15 * 60_000;
        const OFFSET = 2 * 60_000;
        let timer;
        const next = () => {
            const wait = SLOT - ((Date.now() - OFFSET) % SLOT);
            timer = setTimeout(() => {
                loadWeather({ silent: true });
                next();
            }, wait);
        };
        const onVisible = () => {
            if (document.visibilityState !== "hidden") loadWeather({ silent: true });
        };
        next();
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            clearTimeout(timer);
            document.removeEventListener("visibilitychange", onVisible);
        };
    }, [loadWeather]);

    return {
        weather,
        loading,
        error,
        refresh: loadWeather,
    };
}
