// Role ranks, lowest to highest. "admin" is the user flag (is_admin); the rest come from user_networks.
export const RANK = { guest: 0, user: 1, manager: 2, moderator: 3, admin: 4 };
export const ROLES = Object.keys(RANK);
export const NETWORK_ROLES = ["moderator", "manager", "user", "guest"];

export const atLeast = (role, min) => (RANK[role] ?? -1) >= RANK[min];
