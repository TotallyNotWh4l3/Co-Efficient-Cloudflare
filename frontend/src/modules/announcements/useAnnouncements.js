import { useCallback } from "react";
import { useModuleQuery, useInvalidate } from "../../shared/query/useModuleQuery";
import service from "./announcementService";

const empty = [];
export default function useAnnouncements({ recentOnly = true } = {}) {
    const query = useModuleQuery("announcements", [recentOnly ? "recent" : "all"], async signal => {
        const data = await (recentOnly ? service.getRecent(signal) : service.getAll(signal));
        return Array.isArray(data) ? [...data].sort((a, b) =>
            Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)) || new Date(b.createdAt) - new Date(a.createdAt)) : [];
    });
    const announcements = query.data ?? empty;
    const invalidate = useInvalidate();
    const write = useCallback(async (method, ...args) => {
        const value = await service[method](...args);
        await invalidate("announcements");
        return value;
    }, [invalidate]);
    const createAnnouncement = useCallback(payload => write("create", payload), [write]);
    const updateAnnouncement = useCallback((id, payload) => write("update", id, payload), [write]);
    const deleteAnnouncement = useCallback(id => write("remove", id), [write]);
    const markAsRead = useCallback(async id => {
        try { await write("markRead", id); }
        catch (error) { console.warn("Could not mark announcement read", error.message); }
    }, [write]);
    return { ...query, announcements, isLoading: query.loading,
        error: query.data ? null : query.error?.message, createAnnouncement, updateAnnouncement,
        deleteAnnouncement, markAsRead, unreadCount: announcements.filter(item => !item.isRead).length };
}
