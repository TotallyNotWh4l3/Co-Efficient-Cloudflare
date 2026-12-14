import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/requireRole.js";
import { RANK, ROLES, NETWORK_ROLES, atLeast } from "../../lib/permissions.js";
import { resolveNetwork } from "../../lib/access.js";
import { hashPassword, verifyPassword } from "../../lib/password.js";
import { issueToken } from "../../lib/token.js";
import { TARGET_SQL, checkAuthority as check, upsertMembership, membershipScope } from "../../lib/authority.js";
import { audit } from "../../lib/audit.js";
import { MAX_ICON_BYTES, iconVersion, sniffImage } from "../../lib/icon.js";
import { bumpSync, now, isUniqueError } from "../../lib/sync.js";

const users = new Hono();
users.use(authenticate);

const publicUser = (row) => ({
    id: row.id,
    username: row.username,
    displayName: row.display_name ?? row.username,
    icon: row.icon_key ? iconVersion(row.icon_key) : null,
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

// ---------- own icon (stored in R2; needs the ICONS binding, see wrangler.jsonc) ----------

const noStorage = (c) => c.json({ message: "Icon storage is not configured." }, 501);

// Body: the image itself (PNG, JPEG or WebP, up to 200 KB; the client should shrink it to about 256x256).
users.put("/me/icon", requireRole("user"), async (c) => {
    if (!c.env.ICONS) return noStorage(c);
    const bytes = new Uint8Array(await c.req.arrayBuffer());
    if (bytes.length === 0) return c.json({ message: "The image is empty." }, 400);
    if (bytes.length > MAX_ICON_BYTES) return c.json({ message: "The image is larger than 200 KB." }, 413);
    const type = sniffImage(bytes);
    if (!type) return c.json({ message: "Use a PNG, JPEG or WebP image." }, 415);

    const user = c.get("user");
    const key = `icons/${user.id}/${crypto.randomUUID().slice(0, 8)}.${type.ext}`;
    await c.env.ICONS.put(key, bytes, { httpMetadata: { contentType: type.mime } });
    await c.env.DB.prepare("UPDATE users SET icon_key = ? WHERE id = ?").bind(key, user.id).run();
    if (user.icon_key) await c.env.ICONS.delete(user.icon_key).catch(() => {});
    return c.json({ icon: iconVersion(key) });
});

users.delete("/me/icon", requireRole("user"), async (c) => {
    const user = c.get("user");
    await c.env.DB.prepare("UPDATE users SET icon_key = NULL WHERE id = ?").bind(user.id).run();
    if (user.icon_key && c.env.ICONS) await c.env.ICONS.delete(user.icon_key).catch(() => {});
    return c.json({ icon: null });
});

// Needs the login token, so fetch it with the API client and show it as a blob. Visible to yourself,
// to Administrators' icons, and to members of the active network or its parent. Not to guest sessions.
users.get("/:id/icon", async (c) => {
    const access = c.get("access");
    if (!c.env.ICONS) return noStorage(c);
    if (access.session) return c.json({ message: "You do not have permission to perform this action." }, 403);

    const id = Number(c.req.param("id"));
    const row = Number.isInteger(id)
        ? await c.env.DB.prepare("SELECT icon_key, is_admin FROM users WHERE id = ?").bind(id).first()
        : null;
    if (!row?.icon_key) return c.json({ message: "No icon." }, 404);

    const allowed =
        id === c.get("user").id ||
        row.is_admin ||
        access.role === "admin" ||
        (await c.env.DB.prepare(
            `SELECT 1 FROM user_networks WHERE user_id = ?1
             AND network_id IN (?2, COALESCE((SELECT parent_id FROM networks WHERE id = ?2), -1))`,
        )
            .bind(id, access.networkId)
            .first());
    if (!allowed) return c.json({ message: "No icon." }, 404);

    const object = await c.env.ICONS.get(row.icon_key);
    if (!object) return c.json({ message: "No icon." }, 404);
    return new Response(object.body, {
        headers: {
            "Content-Type": object.httpMetadata?.contentType ?? "application/octet-stream",
            "Cache-Control": "private, max-age=3600",
        },
    });
});

// Needs the current password. The old tokens stop working; the answer carries a new one for this session.
users.patch("/me/password", requireRole("user"), async (c) => {
    const user = c.get("user");
    const limited = await c.env.LOGIN_LIMITER.limit({ key: `password|${user.id}` });
    if (!limited.success) return c.json({ message: "Too many attempts. Please wait a minute and try again." }, 429);

    const { currentPassword, newPassword } = (await c.req.json().catch(() => null)) ?? {};
    if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
        return c.json({ message: "The current and the new password are required." }, 400);
    }
    if (newPassword.length < 8 || newPassword.length > 200) {
        return c.json({ message: "Password must be 8 to 200 characters." }, 400);
    }

    const row = await c.env.DB.prepare("SELECT password_hash, token_version FROM users WHERE id = ?").bind(user.id).first();
    if (!(await verifyPassword(currentPassword, row.password_hash, c.env.PASSWORD_PEPPER))) {
        return c.json({ message: "The current password is incorrect." }, 403);
    }

    const hash = await hashPassword(newPassword, c.env.PASSWORD_PEPPER);
    await c.env.DB.batch([
        c.env.DB.prepare("UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?").bind(hash, user.id),
        log(c, "password.change", null),
    ]);
    return c.json({ token: await issueToken(c.env, { id: user.id, token_version: row.token_version + 1 }) });
});

// ---------- management: Administrator anywhere, Moderator inside their own network ----------

users.use(requireRole("moderator"));

const checkAuthority = (c, target, newRole) => check(c.env.DB, { actor: c.get("user"), ...c.get("access") }, target, newRole);

const loadTarget = (c) =>
    c.env.DB.prepare(`${TARGET_SQL} WHERE u.id = ?`)
        .bind(c.get("access").networkId, Number(c.req.param("id")))
        .first();

const log = (c, action, detail) =>
    audit(c.env.DB, { networkId: c.get("access").networkId, actorId: c.get("user").id, action, detail });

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

    statements.push(log(c, "user.create", { username: name, role }));

    try {
        await c.env.DB.batch(statements);
    } catch (error) {
        if (isUniqueError(error)) return c.json({ message: "Username already exists." }, 409);
        throw error;
    }
    const created = await c.env.DB.prepare(`${TARGET_SQL} WHERE u.username = ?`).bind(networkId, name).first();
    return c.json(publicUser(created), 201);
});

// ---------- batch creation ----------
// POST /api/users/batch { users: [{ username, password?, role? }], networkIds?: [id] }
// Every user joins the active network, plus each network in `networkIds` (same role). A missing
// password is generated and returned once. Each user succeeds or fails on its own; the answer is
// { results: [{ username, ok, id?, password?, error? }] }. Capped per request because every
// password is hashed (the client sends larger lists in several requests).
const MAX_BATCH = 10;
const PASSWORD_CHARS = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const generatePassword = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => PASSWORD_CHARS[b % PASSWORD_CHARS.length]).join("");

users.post("/batch", async (c) => {
    const { networkId, role: actorRole } = c.get("access");
    const body = (await c.req.json().catch(() => null)) ?? {};
    const list = body.users;
    if (!Array.isArray(list) || list.length === 0 || list.length > MAX_BATCH) {
        return c.json({ message: `Send between 1 and ${MAX_BATCH} users per request.` }, 400);
    }
    const extra = body.networkIds ?? [];
    if (!Array.isArray(extra) || !extra.every(Number.isInteger) || extra.length > 20) {
        return c.json({ message: "networkIds must be a list of network ids." }, 400);
    }

    // The caller must be a Moderator (or Administrator) in every extra network, and cannot grant
    // a role above their own there. Checked up front, so nothing is half-attached.
    const targets = [{ id: networkId, role: actorRole }];
    for (const id of new Set(extra)) {
        if (id === networkId) continue;
        const access = await resolveNetwork(c.env.DB, c.get("user"), id);
        if (!access || !atLeast(access.role, "moderator")) {
            return c.json({ message: "You do not have permission to add users to one of those networks." }, 403);
        }
        targets.push({ id, role: access.role });
    }

    const seen = new Set();
    const results = [];
    for (const item of list) {
        const name = typeof item?.username === "string" ? item.username.trim() : "";
        const role = item?.role ?? "user";
        const given = typeof item?.password === "string" && item.password !== "" ? item.password : null;
        const fail = (error) => results.push({ username: name, ok: false, error });

        if (!name || name.length > 64) { fail("Username must be 1 to 64 characters."); continue; }
        if (seen.has(name.toLowerCase())) { fail("Listed more than once."); continue; }
        seen.add(name.toLowerCase());
        if (!NETWORK_ROLES.includes(role)) { fail("Invalid role."); continue; }
        if (targets.some((t) => RANK[role] > RANK[t.role])) { fail("You cannot grant a role above your own."); continue; }
        if (given !== null && (given.length < 8 || given.length > 200)) { fail("Password must be 8 to 200 characters."); continue; }

        const password = given ?? generatePassword();
        const hash = await hashPassword(password, c.env.PASSWORD_PEPPER);
        const statements = [
            c.env.DB.prepare("INSERT INTO users (username, password_hash, is_admin) VALUES (?, ?, 0)").bind(name, hash),
            ...targets.map((t) =>
                c.env.DB.prepare(
                    `INSERT INTO user_networks (user_id, network_id, role, moderator_since)
                     SELECT id, ?, ?, ? FROM users WHERE username = ?`,
                ).bind(t.id, role, role === "moderator" ? now() : null, name),
            ),
            ...targets.map((t) => bumpSync(c.env.DB, t.id, "users")),
            audit(c.env.DB, { networkId, actorId: c.get("user").id, action: "user.create", detail: { username: name, role, batch: true } }),
        ];
        try {
            await c.env.DB.batch(statements);
        } catch (error) {
            if (isUniqueError(error)) { fail("Username already exists."); continue; }
            throw error;
        }
        const created = await c.env.DB.prepare("SELECT id FROM users WHERE username = ?").bind(name).first();
        results.push({ username: name, ok: true, id: created.id, ...(given === null ? { password } : {}) });
    }
    return c.json({ results });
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
    statements.push(bumpSync(c.env.DB, networkId, "users"), log(c, "user.role", { userId: target.id, username: target.username, role }));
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

    // A password opens every network the account is in, so all of them must be the caller's.
    if (c.get("access").role !== "admin" && (await membershipScope(c.env.DB, c.get("user").id, target.id)).outside > 0) {
        return c.json({ message: "This account also belongs to another network. Ask the Administrator." }, 403);
    }

    const hash = await hashPassword(password, c.env.PASSWORD_PEPPER);
    await c.env.DB.batch([
        c.env.DB.prepare("UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?").bind(hash, target.id),
        log(c, "user.password", { userId: target.id, username: target.username }),
    ]);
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
            log(c, "user.delete", { userId: target.id, username: target.username }),
        ]);
        if (target.icon_key && c.env.ICONS) await c.env.ICONS.delete(target.icon_key).catch(() => {});
        return c.json({ message: "User deleted." });
    }

    await c.env.DB.batch([
        c.env.DB.prepare("DELETE FROM user_networks WHERE user_id = ? AND network_id = ?").bind(target.id, networkId),
        c.env.DB.prepare("DELETE FROM user_network_settings WHERE user_id = ? AND network_id = ?").bind(target.id, networkId),
        bumpSync(c.env.DB, networkId, "users"),
        log(c, "member.remove", { userId: target.id, username: target.username }),
    ]);
    return c.json({ message: "User removed from this network." });
});

export default users;
