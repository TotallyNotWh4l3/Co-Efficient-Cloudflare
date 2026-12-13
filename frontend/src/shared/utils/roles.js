// ===================================================
// ファイル名: roles.js
// 概要: ロール（権限）の共通ヘルパー
//       サーバー (workers/src/lib/permissions.js) の RANK と同じ並び。
//       画面側の判定はここだけを使い、文字列比較をあちこちに書かない。
//       ※ 表示を隠すだけで、本当の制限は必ずサーバー側で行われる。
// ===================================================

// Lowest to highest.
export const ROLE_RANK = { guest: 0, user: 1, manager: 2, moderator: 3, admin: 4 };
export const ROLE_ORDER = Object.keys(ROLE_RANK);

const roleName = (userOrRole) =>
    String((typeof userOrRole === "string" ? userOrRole : userOrRole?.role) ?? "").toLowerCase();

/** Rank of a user object or a role string; -1 when unknown or signed out. */
export const rankOf = (userOrRole) => ROLE_RANK[roleName(userOrRole)] ?? -1;

export const atLeast = (userOrRole, min) => rankOf(userOrRole) >= ROLE_RANK[min];

/** Everyone except a Guest (or a signed-out visitor) may write. */
export const canWrite = (userOrRole) => atLeast(userOrRole, "user");

/**
 * Announcements and events: your own; Administrators anything;
 * Managers and above those of lower-ranked authors. Guests nothing.
 */
export function canModifyItem(actor, { authorId, authorRole }) {
    if (!actor || !canWrite(actor)) return false;
    if (roleName(actor) === "admin" || authorId === actor.id) return true;
    return atLeast(actor, "manager") && rankOf(actor) > rankOf(authorRole);
}
