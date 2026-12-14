// ===================================================
// ファイル名: dashboardService.js
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: ダッシュボードAPIサービス
// ===================================================

import apiClient from "../../shared/api/apiClient";

const BASE = "/dashboard";

const dashboardService = {
    getState: () => apiClient.get(BASE).then((r) => r.data),
    reset: () => apiClient.post(`${BASE}/reset`).then((r) => r.data),
    updateLayout: (updates) => apiClient.patch(`${BASE}/layout`, updates).then((r) => r.data),
    addModule: (type, settings, layout) =>
        apiClient.post(`${BASE}/modules`, { type, settings, layout }).then((r) => r.data),
    removeModule: (id) => apiClient.delete(`${BASE}/modules/${id}`).then((r) => r.data),
    updateModuleSettings: (id, key, value) =>
        apiClient.patch(`${BASE}/modules/${id}/settings`, { key, value }).then((r) => r.data),
    updateModuleLayout: (id, layout) =>
        apiClient.patch(`${BASE}/modules/${id}/layout`, layout).then((r) => r.data),
    moveModule: (id, cellIndex) =>
        apiClient.patch(`${BASE}/modules/${id}/position`, { cellIndex }).then((r) => r.data),
};

export default dashboardService;
