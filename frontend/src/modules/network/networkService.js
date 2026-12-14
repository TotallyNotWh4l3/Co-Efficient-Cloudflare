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

// Administrator: a top-level network. A Moderator may pass the parentId of a network they moderate.
export async function createNetwork(name, parentId = null) {
    const { data } = await API.post("/networks", { name, parentId });

    return data;
}

export async function renameNetwork(id, name) {
    const { data } = await API.patch(`/networks/${id}`, { name });

    return data;
}

// Deletes the network and everything in it; the server wants the exact name as confirmation.
export async function deleteNetwork(id, name) {
    const { data } = await API.delete(`/networks/${id}`, { params: { confirm: name } });

    return data;
}

export async function setupNetwork(payload) {
    const { data } = await API.post("/networks/setup", payload);
    return data;
}

export async function getNetworkMembers(id) {
    const { data } = await API.get(`/networks/${id}/members`);
    return data;
}
