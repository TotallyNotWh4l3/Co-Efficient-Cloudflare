// ===================================================
// ファイル名: adminService.js
// 概要: 管理ダッシュボードAPI (Moderator 以上。Administrator は全ネットワーク、
//       Moderator は自分のネットワークとそのサブネットワーク)
// ===================================================

import apiClient from "../../shared/api/apiClient";

// { database, users, networks, guestSessions, displaySessions: { active, lastSeen },
//   weather: { cachedLocations, lastFetch } }
export function getOverview() {
    return apiClient.get("/admin/overview").then(({ data }) => data);
}

// Newest first. Page with `before` = id of the last entry already shown.
export function getAudit({ limit = 50, before } = {}) {
    return apiClient
        .get("/admin/audit", { params: { limit, ...(before ? { before } : {}) } })
        .then(({ data }) => data);
}
