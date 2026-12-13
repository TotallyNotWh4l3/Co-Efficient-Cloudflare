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

export const createNetwork = (name, parentId = null) => API.post("/networks", { name, parentId });
export const renameNetwork = (id, name) => API.patch(`/networks/${id}`, { name });
export const deleteNetwork = (id, name) => API.delete(`/networks/${id}`, { params: { confirm: name } });

// [{ id, username, displayName, role, moderatorSince }]
export async function getMembers(id) {
    const { data } = await API.get(`/networks/${id}/members`);

    return data;
}

export const saveMember = (id, userId, role) => API.put(`/networks/${id}/members/${userId}`, { role });
export const removeMember = (id, userId) => API.delete(`/networks/${id}/members/${userId}`);
