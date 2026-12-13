// ===================================================
// ファイル名: guestService.js
// 概要: ゲストセッションAPI (Moderator 以上)
// ===================================================

import apiClient from "../../shared/api/apiClient";

export function getSessions() {
    return apiClient.get("/guest/sessions").then(({ data }) => data);
}

// { name, expiresInHours?, subNetworks?, layout?: "mine" } -> the session plus `code`, which
// the server shows only this once (it keeps only a hash).
export function createSession(payload) {
    return apiClient.post("/guest/sessions", payload).then(({ data }) => data);
}

export function revokeSession(id) {
    return apiClient.delete(`/guest/sessions/${id}`).then(({ data }) => data);
}
