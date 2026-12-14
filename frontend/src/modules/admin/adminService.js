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

// Read-only lists behind the overview cards (same scope as the overview).
// [{ id, username, displayName, isAdmin, createdAt, memberships: [{ networkId, network, role }] }]
export function getUserList() {
    return apiClient.get("/admin/users").then(({ data }) => data);
}

// Active ones: [{ id, networkId, name, createdBy, createdAt, expiresAt (null = 24/7), subNetworks, hasLayout }]
export function getGuestSessionList() {
    return apiClient.get("/admin/guest-sessions").then(({ data }) => data);
}

// Paired screens that are not revoked: [{ id, networkId, name, approvedBy, createdAt, lastSeenAt }]
export function getScreenList() {
    return apiClient.get("/admin/screens").then(({ data }) => data);
}
