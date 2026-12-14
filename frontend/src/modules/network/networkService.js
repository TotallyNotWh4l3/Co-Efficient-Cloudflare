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

<<<<<<< HEAD
export const createNetwork = (name, parentId = null) => API.post("/networks", { name, parentId });
export const renameNetwork = (id, name) => API.patch(`/networks/${id}`, { name });
export const deleteNetwork = (id, name) => API.delete(`/networks/${id}`, { params: { confirm: name } });

// [{ id, username, displayName, role, moderatorSince }]
export async function getMembers(id) {
    const { data } = await API.get(`/networks/${id}/members`);
=======
// Adds existing users to a network with one role: { results: [{ id, username, ok, error? }] }.
export async function addMembersBatch(networkId, userIds, role) {
    const { data } = await API.post(`/networks/${networkId}/members/batch`, { userIds, role });
>>>>>>> 8617622f52573930d5d24700986b6f5debb17612

    return data;
}

<<<<<<< HEAD
export const saveMember = (id, userId, role) => API.put(`/networks/${id}/members/${userId}`, { role });
export const removeMember = (id, userId) => API.delete(`/networks/${id}/members/${userId}`);
=======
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
>>>>>>> 8617622f52573930d5d24700986b6f5debb17612
