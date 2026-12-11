// Rules shared by announcements and schedule items.
import { RANK, atLeast } from "./permissions.js";
import { legacyRole } from "./access.js";

/** Your own items; Administrators any; Managers and above those of lower-ranked authors. */
export const canModify = (user, access, row) =>
    access.role === "admin" ||
    row.author_id === user.id ||
    (atLeast(access.role, "manager") && RANK[access.role] > (RANK[row.author_role] ?? 0));

export const actorOf = (user, access) => ({
    id: user.id,
    name: user.display_name ?? user.username,
    role: access.role,
});

export const shownRole = (role) => legacyRole(role);

/** The active network and its parent (content flows down). Use as `network_id IN (?, ?)`. */
export async function readableNetworks(db, networkId) {
    const network = await db.prepare("SELECT parent_id FROM networks WHERE id = ?").bind(networkId).first();
    return [networkId, network?.parent_id ?? -1];
}

export const isText = (value, max) => typeof value === "string" && value.length <= max;
