
// ===================================================
// ファイル名: locationService.js
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: ロケーションAPIサービス
// ===================================================

import apiClient from "../../shared/api/apiClient";

const BASE = "/locations";

const locationService = {
    getAll: (signal) => apiClient.get(BASE, { signal }).then((r) => r.data),
    create: (payload) => apiClient.post(BASE, payload).then((r) => r.data),
    update: (id, payload) => apiClient.patch(`${BASE}/${id}`, payload).then((r) => r.data),
    remove: (id) => apiClient.delete(`${BASE}/${id}`).then((r) => r.data),
};

export default locationService;
