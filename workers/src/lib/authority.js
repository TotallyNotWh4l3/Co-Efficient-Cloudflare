// Who may change whom inside one network. Shared by /api/users and /api/networks/:id/members.
import { RANK } from "./permissions.js";
import { now } from "./sync.js";

// A user with their membership row in network ?1 (role is NULL when they are not a member).
export const TARGET_SQL = `
    SELECT u.id, u.username, u.display_name, u.icon_key, u.is_admin, u.created_at, m.role, m.moderator_since
    FROM users u LEFT JOIN user_networks m ON m.user_id = u.id AND m.network_id = ?`;

/**
 * ctx = { actor, networkId, role } (role "admin" or the actor's role in that network).
 * Returns an error message, or null when the change is allowed.
 */
export async function checkAuthority(db, ctx, target, newRole) {
    const { actor, networkId, role } = ctx;
    if (target.id === actor.id) return "You cannot change your own account this way.";
    if (role === "admin") return null;

    if (target.is_admin) return "Only an Administrator can change an Administrator.";
    if (target.role === null) return "That user is not in this network.";
    if (newRole && RANK[newRole] > RANK[role]) return "You cannot grant a role above your own.";

    // Among Moderators, whoever got the role first ranks higher.
    if (target.role === "moderator") {
        const mine = await db
            .prepare("SELECT role, moderator_since FROM user_networks WHERE user_id = ? AND network_id = ?")
            .bind(actor.id, networkId)
            .first();
        // No row here means the Moderator role is inherited from the parent network, which outranks.
        if (mine?.role === "moderator") {
            const senior =
                mine.moderator_since < target.moderator_since ||
                (mine.moderator_since === target.moderator_since && actor.id < target.id);
            if (!senior) return "A Moderator who was appointed earlier ranks higher than you.";
        }
    }
    return null;
}

export const upsertMembership = (db, userId, networkId, role) =>
    db
        .prepare(
            `INSERT INTO user_networks (user_id, network_id, role, moderator_since) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(user_id, network_id) DO UPDATE SET
                 role = excluded.role,
                 moderator_since = CASE WHEN excluded.role = 'moderator'
                     THEN COALESCE(user_networks.moderator_since, excluded.moderator_since) ELSE NULL END`,
        )
        .bind(userId, networkId, role, role === "moderator" ? now() : null);

/**
 * Counts the target's memberships inside and outside the actor's scope: the networks the actor
 * moderates and their sub-networks. Accounts never cross that line for anyone but an Administrator.
 */
export async function membershipScope(db, actorId, targetId) {
    const row = await db
        .prepare(
            `SELECT COUNT(s.id) AS inside, COUNT(*) - COUNT(s.id) AS outside
             FROM user_networks t LEFT JOIN (
                 SELECT n.id FROM networks n JOIN user_networks m
                 ON m.network_id IN (n.id, n.parent_id)
                 WHERE m.user_id = ?1 AND m.role = 'moderator' GROUP BY n.id
             ) s ON s.id = t.network_id
             WHERE t.user_id = ?2`,
        )
        .bind(actorId, targetId)
        .first();
    return { inside: row.inside, outside: row.outside };
}
