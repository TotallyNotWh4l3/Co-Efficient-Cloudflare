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

// Adds existing users to a network with one role: { results: [{ id, username, ok, error? }] }.
export async function addMembersBatch(networkId, userIds, role) {
    const { data } = await API.post(`/networks/${networkId}/members/batch`, { userIds, role });

    return data;
}
