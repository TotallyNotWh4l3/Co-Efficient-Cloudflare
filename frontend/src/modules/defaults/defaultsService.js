// ===================================================
// ファイル名: defaultsService.js
// 概要: ネットワークの既定値API (管理者のみ)。既定のテーマとデスクトップのレイアウト。
// ===================================================

import API from "../../shared/api/apiClient";

export async function getDefaults() {
    const { data } = await API.get("/defaults");
    return data;
}

// Send only what changes. themeId: a theme id or null (built-in); layout: "mine" or null (built-in).
export async function saveDefaults(changes) {
    const { data } = await API.put("/defaults", changes);
    return data;
}
