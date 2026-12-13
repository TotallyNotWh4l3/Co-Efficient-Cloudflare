// ===================================================
// ファイル名: networkService.js
// 概要: ネットワーク一覧API (切り替え用)
// ===================================================

import API from "../../shared/api/apiClient";

// [{ id, name, parentId, role, createdAt }] - the networks the caller can switch between.
export async function getNetworks() {
    const { data } = await API.get("/networks");

    return data;
}
