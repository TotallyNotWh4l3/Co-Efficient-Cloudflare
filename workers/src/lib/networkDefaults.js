// Defaults an Administrator sets per network (table network_defaults): the theme and the
// dashboard layout that anyone who has not chosen yet starts with. A sub-network without a row
// of its own uses its parent's. No row, or a NULL column, means the built-in default.

/** The row that applies to this network (its own, else its parent's), or null. */
export async function loadNetworkDefaults(db, networkId) {
    const row = await db
        .prepare(
            `SELECT d.theme_id, d.layout, d.updated_at
             FROM network_defaults d
             WHERE d.network_id IN (?1, COALESCE((SELECT parent_id FROM networks WHERE id = ?1), -1))
             ORDER BY d.network_id = ?1 DESC LIMIT 1`,
        )
        .bind(networkId)
        .first();
    return row ?? null;
}
