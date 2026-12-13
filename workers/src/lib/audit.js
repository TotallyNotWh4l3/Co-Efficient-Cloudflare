// Security and change log. Returns a prepared statement so it joins the db.batch() of the change it records.
// Never put passwords, tokens or guest codes in `detail`.
export const audit = (db, { networkId = null, actorId = null, action, detail = null }) =>
    db
        .prepare("INSERT INTO audit_log (network_id, actor_id, action, detail) VALUES (?, ?, ?, ?)")
        .bind(networkId, actorId, action, detail === null ? null : JSON.stringify(detail));

export const AUDIT_RETENTION_DAYS = 90;

export const purgeAudit = (db) =>
    db
        .prepare("DELETE FROM audit_log WHERE created_at < ?")
        .bind(new Date(Date.now() - AUDIT_RETENTION_DAYS * 86_400_000).toISOString())
        .run();
