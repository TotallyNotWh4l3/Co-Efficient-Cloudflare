// Which themes and locations a user may see in a network.
// - network-wide items of the active network, and of its parent (sub-networks can use them)
// - the user's own private items; Administrators also see everyone's private items
// Moderators do NOT see other people's private items (open decision, default: no).

/** SQL condition and bindings for a table with network_id, scope, owner_id. */
export async function visibleWhere(db, user, access) {
    const network = await db
        .prepare("SELECT parent_id FROM networks WHERE id = ?")
        .bind(access.networkId)
        .first();
    const parent = network?.parent_id ?? -1;
    const sharedIds = [access.networkId, parent];

    if (access.role === "admin") {
        return {
            sql: "(network_id = ? AND scope = 'private' OR scope = 'network' AND network_id IN (?, ?))",
            binds: [access.networkId, ...sharedIds],
            parent,
        };
    }
    return {
        sql: "(scope = 'network' AND network_id IN (?, ?) OR scope = 'private' AND network_id = ? AND owner_id = ?)",
        binds: [...sharedIds, access.networkId, user.id],
        parent,
    };
}

/** Private themes follow their owner, not the current network. Locations keep their existing rules. */
export async function visibleThemeWhere(db, user, access) {
    const network = await db.prepare("SELECT parent_id FROM networks WHERE id = ?").bind(access.networkId).first();
    return { sql: "(scope = 'network' AND network_id IN (?, ?) OR scope = 'private' AND owner_id = ?)", binds: [access.networkId, network?.parent_id ?? -1, user.id] };
}
