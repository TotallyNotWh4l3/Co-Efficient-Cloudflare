// ===================================================
// ファイル名: announcementService.js
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: お知らせAPIサービス
// ===================================================

import apiClient from "../../shared/api/apiClient";

const BASE = "/announcements";

const announcementService = {
    getRecent: (signal) => apiClient.get(`${BASE}/recent`, { signal }).then((r) => r.data),
    getAll: (signal) => apiClient.get(BASE, { signal }).then((r) => r.data),
    getArchived: () => apiClient.get(`${BASE}/archive`).then((r) => r.data),
    getSince: (sinceIso) =>
        apiClient.get(`${BASE}/sync?since=${encodeURIComponent(sinceIso)}`).then((r) => r.data),
    getLogs: (id) => apiClient.get(`${BASE}/${id}/logs`).then((r) => r.data),

    create: (payload) => apiClient.post(BASE, payload).then((r) => r.data),
    update: (id, payload) => apiClient.patch(`${BASE}/${id}`, payload).then((r) => r.data),
    remove: (id) => apiClient.delete(`${BASE}/${id}`).then((r) => r.data),
    archive: (id) => apiClient.post(`${BASE}/${id}/archive`).then((r) => r.data),
    restore: (id) => apiClient.post(`${BASE}/${id}/restore`).then((r) => r.data),
    markRead: (id) => apiClient.post(`${BASE}/${id}/read`).then((r) => r.data),
    getUnreadCount: () => apiClient.get(`${BASE}/unread-count`).then((r) => r.data),
};

export default announcementService;
