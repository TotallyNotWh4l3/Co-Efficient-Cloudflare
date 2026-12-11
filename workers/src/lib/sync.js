// Per-network version counters that GET /api/sync will report (WS1).
// Returns a prepared statement so it can join a db.batch() with the write it belongs to.
export const bumpSync = (db, networkId, resource) =>
    db
        .prepare(
            `INSERT INTO sync_versions (network_id, resource, version) VALUES (?, ?, 1)
             ON CONFLICT(network_id, resource) DO UPDATE SET version = version + 1`,
        )
        .bind(networkId, resource);

export const now = () => new Date().toISOString();

export const isUniqueError = (error) => String(error?.message).includes("UNIQUE constraint failed");
