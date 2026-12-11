
// ===================================================
// ファイル名: useThemes.js
// 概要: テーマ情報を取得するカスタムフック
//       旧: 45秒ごとのポーリングだったものを廃止し、バックエンドが
//       配信する themes:theme-created/theme-updated/theme-removed を
//       購読する方式に変更。
// ===================================================

import { useCallback, useEffect, useState, useRef } from "react";
import { useLanguage } from "../settings/useLanguage";
import { useAuth } from "../auth/useAuth";
import themeService from "./themeService";
import { useSync } from "../../shared/sse/RealtimeContext";

export function useThemes({ live = true } = {}) {
    const lang = useLanguage();
    const langRef = useRef(lang);
    langRef.current = lang; // read inside callbacks without re-creating them

    const { user } = useAuth();

    const [themes, setThemes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const load = useCallback(async ({ silent = false } = {}) => {
        if (!silent) setLoading(true);
        setError(null);
        try {
            const data = await themeService.getAll();
            setThemes(Array.isArray(data) ? data : []);
        } catch (e) {
            setError(e.message || langRef.current.errors.loadThemes);
        } finally {
            if (!silent) setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!user) {
            setThemes([]);
            setLoading(false);
            return;
        }
        load();
    }, [user, load]);

    const createTheme = useCallback(async (payload) => {
        const created = await themeService.create(payload);
        setThemes((prev) => {
            const exists = prev.some((t) => t.id === created.id);
            return exists
                ? prev.map((t) => (t.id === created.id ? created : t))
                : [...prev, created];
        });
        return created;
    }, []);

    const updateTheme = useCallback(async (id, updates) => {
        const updated = await themeService.update(id, updates);
        setThemes((prev) => prev.map((t) => (t.id === id ? updated : t)));
        return updated;
    }, []);

    const deleteTheme = useCallback(async (id) => {
        await themeService.remove(id);
        setThemes((prev) => prev.filter((t) => t.id !== id));
    }, []);

    useSync("themes", () => load({ silent: true }), live && Boolean(user));

    return { themes, loading, error, reload: load, createTheme, updateTheme, deleteTheme };
}
