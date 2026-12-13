import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/requireRole.js";
import { now } from "../../lib/sync.js";

// Backend of the admin dashboard (WS9). Administrators see everything;
// Moderators see their active network and its sub-networks.
const admin = new Hono();
admin.use(authenticate);
admin.use(requireRole("moderator"));

/** SQL condition on a network_id column, and its bindings. */
const scopeOf = (c, column) => {
    const { networkId, role } = c.get("access");
    return role === "admin"
        ? { sql: "1 = 1", binds: [] }
        : {
              sql: `${column} IN (SELECT id FROM networks WHERE id = ? OR parent_id = ?)`,
              binds: [networkId, networkId],
          };
};

admin.get("/overview", async (c) => {
    const db = c.env.DB;
    const { role } = c.get("access");
    const members = scopeOf(c, "network_id");
    const networks = scopeOf(c, "id");
    const sessions = scopeOf(c, "network_id");
    const stamp = now();

    const [users, networkCount, guests, displays, weather] = await db.batch([
        role === "admin"
            ? db.prepare("SELECT COUNT(*) AS n FROM users")
            : db.prepare(`SELECT COUNT(DISTINCT user_id) AS n FROM user_networks WHERE ${members.sql}`).bind(...members.binds),
        db.prepare(`SELECT COUNT(*) AS n FROM networks WHERE ${networks.sql}`).bind(...networks.binds),
        db
            .prepare(
                `SELECT COUNT(*) AS n FROM guest_sessions
                 WHERE ${sessions.sql} AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)`,
            )
            .bind(...sessions.binds, stamp),
        db
            .prepare(
                `SELECT COUNT(*) AS n, MAX(last_seen_at) AS lastSeen FROM display_sessions
                 WHERE ${sessions.sql} AND revoked_at IS NULL`,
            )
            .bind(...sessions.binds),
        db.prepare("SELECT COUNT(*) AS n, MAX(fetched_at) AS lastFetch FROM weather_cache"),
    ]);

    return c.json({
        database: "ok", // the batch above would have thrown otherwise
        users: users.results[0].n,
        networks: networkCount.results[0].n,
        guestSessions: guests.results[0].n,
        displaySessions: { active: displays.results[0].n, lastSeen: displays.results[0].lastSeen },
        weather: { cachedLocations: weather.results[0].n, lastFetch: weather.results[0].lastFetch },
    });
});

// Newest first. Page with ?before=<id of the last row seen>. Entries are kept about 90 days.
admin.get("/audit", async (c) => {
    const scope = scopeOf(c, "a.network_id");
    const limit = Math.min(Math.max(Number(c.req.query("limit")) || 50, 1), 200);
    const before = Number(c.req.query("before")) || Number.MAX_SAFE_INTEGER;

    const { results } = await c.env.DB.prepare(
        `SELECT a.id, a.network_id, a.actor_id, u.username AS actor, a.action, a.detail, a.created_at
         FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id
         WHERE ${scope.sql} AND a.id < ? ORDER BY a.id DESC LIMIT ?`,
    )
        .bind(...scope.binds, before, limit)
        .all();

    return c.json(
        results.map((row) => {
            let detail = null;
            try {
                detail = row.detail ? JSON.parse(row.detail) : null;
            } catch {
                detail = null;
            }
            return {
                id: row.id,
                networkId: row.network_id,
                actorId: row.actor_id,
                actor: row.actor,
                action: row.action,
                detail,
                createdAt: row.created_at,
            };
        }),
    );
});

export default admin;
