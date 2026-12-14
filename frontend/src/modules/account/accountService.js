// ===================================================
// ファイル名: accountService.js
// 概要: 自分のアカウントAPI (表示名・アイコン・パスワード)
// ===================================================

import API from "../../shared/api/apiClient";

export async function updateDisplayName(displayName) {
    const { data } = await API.patch("/users/me", { displayName });

    return data;
}

// The body is the image itself (PNG, JPEG or WebP, up to 200 KB).
export async function uploadIcon(blob) {
    const { data } = await API.put("/users/me/icon", blob, {
        headers: { "Content-Type": blob.type || "application/octet-stream" },
    });

    return data;
}

export async function removeIcon() {
    const { data } = await API.delete("/users/me/icon");

    return data;
}

// Needs the login token, so it is fetched with the API client and shown as a blob.
export async function fetchIconBlob(userId) {
    const { data } = await API.get(`/users/${userId}/icon`, { responseType: "blob" });

    return data;
}

// Answers { token }: the old tokens stop working, so the caller must store the new one.
export async function changePassword(currentPassword, newPassword) {
    const { data } = await API.patch("/users/me/password", { currentPassword, newPassword });

    return data;
}
