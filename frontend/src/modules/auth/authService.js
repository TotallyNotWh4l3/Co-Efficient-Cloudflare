
// ===================================================
// ファイル名: authService.js
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: 認証APIサービス
// ===================================================

import API from "../../shared/api/apiClient";

export async function login(username, password) {
    const { data } = await API.post("/auth/login", {
        username,
        password,
    });

    return data;
}

export async function getCurrentUser() {
    const { data } = await API.get("/auth/me");

    return data;
}

// The code comes from the QR link (#guest=<code>). Resolves to { token, user, session }.
export async function guestLogin(code) {
    const { data } = await API.post("/guest/login", { code });

    return data;
}

// Guest tokens last a day; a screen that stays on renews its token.
export async function refreshGuest() {
    const { data } = await API.post("/guest/refresh");

    return data;
}

// Probe a candidate network without changing the active session's request headers.
export async function getNetworkUser(networkId, signal) {
    const { data } = await API.get("/auth/me", {
        headers: { "X-Network-Id": String(networkId) }, signal,
    });
    return data;
}
