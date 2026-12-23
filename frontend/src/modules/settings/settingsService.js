
// ===================================================
// ファイル名: settingsService.js
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: 設定APIサービス
// ===================================================

import apiClient from "../../shared/api/apiClient";

export async function getSettings() {
    const { data } = await apiClient.get("/settings");
    return data;
}

export async function saveSettings(settings, preserveDefaults = false) {
    const { data } = await apiClient.put(preserveDefaults ? "/settings?preserveDefaults=1" : "/settings", settings);
    return data;
}

export async function savePersonalDefaults(edits) {
    const { data } = await apiClient.patch("/settings/module-defaults", { edits });
    return data.moduleDefaults;
}
