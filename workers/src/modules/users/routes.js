import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/requireRole.js";
import { RANK, ROLES } from "../../lib/permissions.js";
import { hashPassword } from "../../lib/password.js";
import { bumpSync, now, isUniqueError } from "../../lib/sync.js";

const users = new Hono();
users.use(authenticate);

const publicUser = (row) => ({
    id: row.id,
    username: row.username,
    displayName: row.display_name ?? row.username,
    role: row.is_admin ? "admin" : (row.role ?? null),
    created_at: row.created_at,
});

// ---------- own profile (any role except read-only) ----------

users.patch("/me", requireRole("user"), async (c) => {
    const body = await c.req.json().catch(() => null);
    const name = body?.displayName;
    if (typeof name !== "string" || name.trim() === "" || name.length > 64) {
        return c.json({ message: "Display name must be 1 to 64 characters." }, 400);
    }
    await c.env.DB.prepare("UPDATE users SET display_name = ? WHERE id = ?")
        .bind(name.trim(), c.get("user").id)
        .run();
    return c.json({ displayName: name.trim() });
});

// ---------- management: Administrator anywhere, Moderator inside their own network ----------

users.use(requireRole("moderator"));

const TARGET_SQL = `
    SELECT u.id, u.username, u.display_name, u.is_admin, u.created_at, m.role, m.moderator_since
    FROM users u LEFT JOIN user_networks m ON m.user_id = u.id AND m.network_id = ?`;

/** Decides whether the caller may change `target` (a row from TARGET_SQL). Returns an error message or null. */
async function checkAuthority(c, target, newRole) {
    const actor = c.get("user");
    const { networkId, role } = c.get("access");
    if (target.id === actor.id) return "You cannot change your own account this way.";
    if (role === "admin") return null;

    if (target.is_admin) return "Only an Administrator can change an Administrator.";
    if (target.role === null) return "That user is not in this network.";
    if (newRole && RANK[newRole] > RANK[role]) return "You cannot grant a role above your own.";

    // Among Moderators, whoever got the role first ranks higher.
    if (target.role === "moderator") {
        const mine = await c.env.DB.prepare(
            "SELECT role, moderator_since FROM user_networks WHERE user_id = ? AND network_id = ?",
        )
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

const loadTarget = (c) =>
    c.env.DB.prepare(`${TARGET_SQL} WHERE u.id = ?`)
        .bind(c.get("access").networkId, Number(c.req.param("id")))
        .first();

const upsertMembership = (db, userId, networkId, role) =>
    db
        .prepare(
            `INSERT INTO user_networks (user_id, network_id, role, moderator_since) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(user_id, network_id) DO UPDATE SET
                 role = excluded.role,
                 moderator_since = CASE WHEN excluded.role = 'moderator'
                     THEN COALESCE(user_networks.moderator_since, excluded.moderator_since) ELSE NULL END`,
        )
        .bind(userId, networkId, role, role === "moderator" ? now() : null);

users.get("/", async (c) => {
    const { networkId, role } = c.get("access");
    // Administrators see every account; Moderators only the members of their network.
    const sql =
        role === "admin"
            ? `${TARGET_SQL} ORDER BY u.username COLLATE NOCASE`
            : `${TARGET_SQL} WHERE m.user_id IS NOT NULL ORDER BY u.username COLLATE NOCASE`;
    const { results } = await c.env.DB.prepare(sql).bind(networkId).all();
    return c.json(results.map(publicUser));
});

users.post("/", async (c) => {
    const { networkId, role: actorRole } = c.get("access");
    const body = await c.req.json().catch(() => null);
    const { username, password } = body ?? {};
    const role = body?.role ?? "user";

    if (typeof username !== "string" || typeof password !== "string" || !username.trim() || !password) {
        return c.json({ message: "Username and password are required." }, 400);
    }
    if (username.trim().length > 64) return c.json({ message: "Username is too long." }, 400);
    if (password.length < 8 || password.length > 200) {
        return c.json({ message: "Password must be 8 to 200 characters." }, 400);
    }
    if (!ROLES.includes(role)) return c.json({ message: "Invalid role." }, 400);
    if (RANK[role] > RANK[actorRole]) return c.json({ message: "You cannot grant a role above your own." }, 403);

    const name = username.trim();
    const hash = await hashPassword(password, c.env.PASSWORD_PEPPER);
    const statements = [
        c.env.DB.prepare("INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, ?)").bind(
            name,
            hash,
            role === "admin" ? 1 : 0,
        ),
    ];
    if (role !== "admin") {
        statements.push(
            c.env.DB.prepare(
                `INSERT INTO user_networks (user_id, network_id, role, moderator_since)
                 SELECT id, ?, ?, ? FROM users WHERE username = ?`,
            ).bind(networkId, role, role === "moderator" ? now() : null, name),
        );
    }

    try {
        await c.env.DB.batch(statements);
    } catch (error) {
        if (isUniqueError(error)) return c.json({ message: "Username already exists." }, 409);
        throw error;
    }
    const created = await c.env.DB.prepare(`${TARGET_SQL} WHERE u.username = ?`).bind(networkId, name).first();
    return c.json(publicUser(created), 201);
});

users.patch("/:id/role", async (c) => {
    const { networkId } = c.get("access");
    const body = await c.req.json().catch(() => null);
    const role = body?.role;
    if (!ROLES.includes(role)) return c.json({ message: "Invalid role." }, 400);

    const target = await loadTarget(c);
    if (!target) return c.json({ message: "User not found." }, 404);
    const denied = await checkAuthority(c, target, role);
    if (denied) return c.json({ message: denied }, 403);

    if (target.is_admin && role !== "admin") {
        const { n } = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE is_admin = 1").first();
        if (n <= 1) return c.json({ message: "There must be at least one Administrator." }, 409);
    }

    const statements = [
        c.env.DB.prepare("UPDATE users SET is_admin = ? WHERE id = ?").bind(role === "admin" ? 1 : 0, target.id),
    ];
    if (role !== "admin") statements.push(upsertMembership(c.env.DB, target.id, networkId, role));
    statements.push(bumpSync(c.env.DB, networkId, "users"));
    await c.env.DB.batch(statements);
    return c.json({ message: "Role updated." });
});

// An administrative override: the old password is not needed. Signs the user out everywhere.
users.patch("/:id/password", async (c) => {
    const body = await c.req.json().catch(() => null);
    const password = body?.password;
    if (typeof password !== "string" || password.length < 8 || password.length > 200) {
        return c.json({ message: "Password must be 8 to 200 characters." }, 400);
    }

    const target = await loadTarget(c);
    if (!target) return c.json({ message: "User not found." }, 404);
    const denied = await checkAuthority(c, target, null);
    if (denied) return c.json({ message: denied }, 403);

    const hash = await hashPassword(password, c.env.PASSWORD_PEPPER);
    await c.env.DB.prepare(
        "UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?",
    )
        .bind(hash, target.id)
        .run();
    return c.json({ message: "Password updated." });
});

// Administrator: deletes the account. Moderator: removes the user from this network only,
// because the account may belong to other networks.
users.delete("/:id", async (c) => {
    const { networkId, role } = c.get("access");
    const target = await loadTarget(c);
    if (!target) return c.json({ message: "User not found." }, 404);
    const denied = await checkAuthority(c, target, null);
    if (denied) return c.json({ message: denied }, 403);

    if (role === "admin") {
        if (target.is_admin) {
            const { n } = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE is_admin = 1").first();
            if (n <= 1) return c.json({ message: "There must be at least one Administrator." }, 409);
        }
        await c.env.DB.batch([
            c.env.DB.prepare("DELETE FROM users WHERE id = ?").bind(target.id),
            bumpSync(c.env.DB, networkId, "users"),
        ]);
        return c.json({ message: "User deleted." });
    }

    await c.env.DB.batch([
        c.env.DB.prepare("DELETE FROM user_networks WHERE user_id = ? AND network_id = ?").bind(target.id, networkId),
        c.env.DB.prepare("DELETE FROM user_network_settings WHERE user_id = ? AND network_id = ?").bind(target.id, networkId),
        bumpSync(c.env.DB, networkId, "users"),
    ]);
    return c.json({ message: "User removed from this network." });
});

export default users;
