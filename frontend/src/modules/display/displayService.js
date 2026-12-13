// ===================================================
// ファイル名: displayService.js
// 概要: ディスプレイ (画面) セッションAPI
//       画面側 (ペアリングコードの取得と承認待ち) は素の axios を使う。
//       apiClient は保存済みトークンを付けたり、401で /login に飛ばしたりするため。
//       管理側 (承認・一覧・取り消し) は Moderator 以上。
// ===================================================

import axios from "axios";
import apiClient from "../../shared/api/apiClient";

// Set once a screen is paired, so that after a revoke it goes back to the pairing code, not the login form.
export const DISPLAY_DEVICE_KEY = "co-efficient-display";

const base = () => apiClient.defaults.baseURL;

// ---- the screen ----

// Resolves to { pairingCode, token, expiresAt }. The token stays in memory until approved.
export function requestPairing() {
    return axios.post(`${base()}/display/pair`, null, { timeout: 10000 }).then(({ data }) => data);
}

// Resolves to { status: "pending" | "approved" | "revoked" | "expired", ... }.
export function getPairingStatus(token) {
    return axios
        .get(`${base()}/display/pair/status`, {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 10000,
        })
        .then(({ data }) => data);
}

// ---- Administrator / Moderator ----

// { code, name, subNetworks?, layout?: "mine" }
export function approvePairing(payload) {
    return apiClient.post("/display/pair/approve", payload).then(({ data }) => data);
}

export function getScreens() {
    return apiClient.get("/display/sessions").then(({ data }) => data);
}

// { name?, layout?: "mine" | null }  (null = use the default layout)
export function updateScreen(id, payload) {
    return apiClient.patch(`/display/sessions/${id}`, payload).then(({ data }) => data);
}

export function revokeScreen(id) {
    return apiClient.delete(`/display/sessions/${id}`).then(({ data }) => data);
}
