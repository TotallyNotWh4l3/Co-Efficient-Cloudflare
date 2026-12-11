// ===================================================
// ファイル名: useAnnouncements.js
// 概要: お知らせフック
//       旧: 45秒ごとのポーリングだったものを廃止し、バックエンドが
//       central SSEController経由で配信する
//       announcements:created/updated/deleted/archived/restored を
//       購読する方式に変更。
// ===================================================

import { useState, useEffect, useCallback, useRef } from "react";
import { useLanguage } from "../settings/useLanguage";
import announcementService from "./announcementService";
import { useSync } from "../../shared/sse/RealtimeContext";

// Mirrors the backend's ORDER BY is_pinned DESC, created_at DESC so the
// list stays correctly ordered after in-place SSE/local updates too, not
// just on initial load (which is already sorted server-side).
function sortAnnouncements(list) {
    return [...list].sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return new Date(b.createdAt) - new Date(a.createdAt);
    });
}

export default function useAnnouncements({ recentOnly = true, live = true } = {}) {
    const lang = useLanguage();
    const langRef = useRef(lang);
    langRef.current = lang; // read inside callbacks without re-creating them

    const [announcements, setAnnouncements] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);

    const load = useCallback(
        async ({ silent = false } = {}) => {
            if (!silent) setIsLoading(true);
            setError(null);
            try {
                const data = recentOnly
                    ? await announcementService.getRecent()
                    : await announcementService.getAll();
                setAnnouncements(Array.isArray(data) ? sortAnnouncements(data) : []);
                if (!Array.isArray(data)) {
                    console.warn("[useAnnouncements] Expected an array, got:", data);
                }
            } catch (e) {
                setError(e.message || langRef.current.errors.loadAnnouncements);
            } finally {
                if (!silent) setIsLoading(false);
            }
        },
        [recentOnly],
    );

    useEffect(() => {
        load();
    }, [load]);

    const createAnnouncement = useCallback(async (payload) => {
        const created = await announcementService.create(payload);
        setAnnouncements((prev) => {
            const list = Array.isArray(prev) ? prev : [];
            if (list.some((a) => a.id === created.id)) return list;
            return sortAnnouncements([created, ...list]);
        });
        return created;
    }, []);

    const updateAnnouncement = useCallback(async (id, payload) => {
        const updated = await announcementService.update(id, payload);
        setAnnouncements((prev) =>
            sortAnnouncements(
                (Array.isArray(prev) ? prev : []).map((a) => (a.id === id ? updated : a)),
            ),
        );
        return updated;
    }, []);

    const deleteAnnouncement = useCallback(async (id) => {
        await announcementService.remove(id);
        setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    }, []);

    const markAsRead = useCallback(async (id) => {
        setAnnouncements((prev) =>
            (Array.isArray(prev) ? prev : []).map((a) =>
                a.id === id ? { ...a, isRead: true } : a,
            ),
        );
        try {
            await announcementService.markRead(id);
        } catch (e) {
            console.error("[useAnnouncements] Failed to mark as read:", e);
        }
    }, []);

    const unreadCount = (Array.isArray(announcements) ? announcements : []).filter(
        (a) => !a.isRead,
    ).length;

    useSync("announcements", () => load({ silent: true }), live);

    return {
        announcements,
        isLoading,
        error,
        reload: load,
        createAnnouncement,
        updateAnnouncement,
        deleteAnnouncement,
        markAsRead,
        unreadCount,
    };
}
