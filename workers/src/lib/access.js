// The one place that decides which network a request acts on and with what role.
// Roles are read from the database on every request, never from the token.

/**
 * Returns { networkId, role } or null if the user may not use the network.
 * With no requested id, picks the user's first network.
 * Membership of a parent network applies to its sub-networks; a sub-network member
 * can read the parent (read-only, as "guest").
 */
export async function resolveNetwork(db, user, requestedId) {
    let id = requestedId === undefined ? null : Number(requestedId);
    if (id !== null && !Number.isInteger(id)) return null;

    if (id === null) {
        const first = user.is_admin
            ? await db.prepare("SELECT id FROM networks ORDER BY id LIMIT 1").first()
            : await db
                  .prepare(
                      "SELECT network_id AS id FROM user_networks WHERE user_id = ? ORDER BY network_id LIMIT 1",
                  )
                  .bind(user.id)
                  .first();
        if (!first) return null;
        id = first.id;
    }

    const network = await db
        .prepare("SELECT id, parent_id FROM networks WHERE id = ?")
        .bind(id)
        .first();
    if (!network) return null;
    if (user.is_admin) return { networkId: id, role: "admin" };

    // A role in the parent wins over a role in the sub-network.
    const inherited = await db
        .prepare(
            `SELECT role FROM user_networks WHERE user_id = ?1 AND network_id IN (?2, ?3)
             ORDER BY network_id = ?3 DESC LIMIT 1`,
        )
        .bind(user.id, id, network.parent_id)
        .first();
    if (inherited) return { networkId: id, role: inherited.role };

    const child = await db
        .prepare(
            `SELECT 1 FROM user_networks m JOIN networks n ON n.id = m.network_id
             WHERE m.user_id = ? AND n.parent_id = ? LIMIT 1`,
        )
        .bind(user.id, id)
        .first();
    return child ? { networkId: id, role: "guest" } : null; // read-only
}

/**
 * The current frontend only knows admin / manager / user. Until it is updated,
 * a Moderator is shown as a manager.
 */
export const legacyRole = (role) => (role === "moderator" ? "manager" : role);
