
// ===================================================
// ファイル名: scheduleService.js
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: スケジュールAPIサービス
// ===================================================

import apiClient from "../../shared/api/apiClient";

const BASE = "/schedule";

const scheduleService = {
    getAll: (signal) => apiClient.get(BASE, { signal }).then((r) => r.data),
    getToday: (signal) => apiClient.get(`${BASE}/today`, { signal }).then((r) => r.data),
    getUpcoming: (limit, signal) =>
        apiClient.get(`${BASE}/upcoming${limit ? `?limit=${limit}` : ""}`, { signal }).then((r) => r.data),
    /** startIso/endIso: 'YYYY-MM-DD' — used by Relative view's rolling window. */
    getRange: (startIso, endIso, signal) =>
        apiClient
            .get(
                `${BASE}/range?start=${encodeURIComponent(startIso)}&end=${encodeURIComponent(endIso)}`,
                { signal },
            )
            .then((r) => r.data),
    getSince: (sinceIso) =>
        apiClient.get(`${BASE}/sync?since=${encodeURIComponent(sinceIso)}`).then((r) => r.data),

    create: (payload) => apiClient.post(BASE, payload).then((r) => r.data),
    update: (id, payload) => apiClient.patch(`${BASE}/${id}`, payload).then((r) => r.data),
    remove: (id) => apiClient.delete(`${BASE}/${id}`).then((r) => r.data),

    // ---- Tags ----
    getTags: (signal) => apiClient.get(`${BASE}/tags`, { signal }).then((r) => r.data),
    upsertTag: (id, color) => apiClient.post(`${BASE}/tags`, { id, color }).then((r) => r.data),
    removeTag: (id) =>
        apiClient.delete(`${BASE}/tags/${encodeURIComponent(id)}`).then((r) => r.data),
};

export default scheduleService;
