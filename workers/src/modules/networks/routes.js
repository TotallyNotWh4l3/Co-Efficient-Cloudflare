import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { RANK, NETWORK_ROLES, atLeast } from "../../lib/permissions.js";
import { resolveNetwork } from "../../lib/access.js";
import { TARGET_SQL, checkAuthority, upsertMembership } from "../../lib/authority.js";
import { audit } from "../../lib/audit.js";
import { bumpSync, now, isUniqueError } from "../../lib/sync.js";

const networks = new Hono();
networks.use(authenticate);

const toClient = (row, role) => ({
    id: row.id,
    name: row.name,
    parentId: row.parent_id,
    role: role ?? row.role,
    createdAt: row.created_at,
});

const validName = (name) => typeof name === "string" && name.trim() !== "" && name.trim().length <= 100;
const body = (c) => c.req.json().catch(() => null);

/** The target network and the caller's access to it, or a Response when the caller must be refused. */
async function target(c, minRole = "moderator") {
    const id = Number(c.req.param("id"));
    const network = Number.isInteger(id)
        ? await c.env.DB.prepare("SELECT * FROM networks WHERE id = ?").bind(id).first()
        : null;
    if (!network) return { error: c.json({ message: "Network not found." }, 404) };
    const access = await resolveNetwork(c.env.DB, c.get("user"), id);
    if (!access || !atLeast(access.role, minRole)) {
        return { error: c.json({ message: "You do not have permission to perform this action." }, 403) };
    }
    return { network, access };
}

// ---------- the networks the caller can switch between ----------

networks.get("/", async (c) => {
    const user = c.get("user");
    if (user.is_admin) {
        const { results } = await c.env.DB.prepare("SELECT * FROM networks ORDER BY id").all();
        return c.json(results.map((row) => toClient(row, "admin")));
    }

    const [inherited, direct, parents] = await c.env.DB.batch([
        // Sub-networks of a network the user belongs to: the parent's role applies.
        c.env.DB.prepare(
            `SELECT n.*, m.role FROM networks n JOIN user_networks m ON m.network_id = n.parent_id
             WHERE m.user_id = ?`,
        ).bind(user.id),
        c.env.DB.prepare(
            `SELECT n.*, m.role FROM networks n JOIN user_networks m ON m.network_id = n.id
             WHERE m.user_id = ?`,
        ).bind(user.id),
        // The parent of a sub-network the user belongs to: read-only.
        c.env.DB.prepare(
            `SELECT p.*, 'guest' AS role FROM networks p JOIN networks s ON s.parent_id = p.id
             JOIN user_networks m ON m.network_id = s.id WHERE m.user_id = ?`,
        ).bind(user.id),
    ]);

    const byId = new Map();
    for (const row of [...inherited.results, ...direct.results, ...parents.results]) {
        if (!byId.has(row.id)) byId.set(row.id, toClient(row));
    }
    return c.json([...byId.values()].sort((a, b) => a.id - b.id));
});

// ---------- create, rename, delete ----------

// Administrator: any network. A Moderator may create sub-networks of a network they moderate.
networks.post("/", async (c) => {
    const user = c.get("user");
    const input = await body(c);
    if (!validName(input?.name)) return c.json({ message: "Name must be 1 to 100 characters." }, 400);
    const name = input.name.trim();

    let parentId = input.parentId ?? null;
    if (parentId !== null) {
        parentId = Number(parentId);
        const parent = Number.isInteger(parentId)
            ? await c.env.DB.prepare("SELECT id, parent_id FROM networks WHERE id = ?").bind(parentId).first()
            : null;
        if (!parent) return c.json({ message: "Parent network not found." }, 404);
        if (parent.parent_id !== null) return c.json({ message: "Sub-networks cannot have sub-networks." }, 400);
        if (!user.is_admin) {
            const access = await resolveNetwork(c.env.DB, user, parentId);
            if (!access || !atLeast(access.role, "moderator")) {
                return c.json({ message: "You do not have permission to perform this action." }, 403);
            }
        }
    } else if (!user.is_admin) {
        return c.json({ message: "Only an Administrator can create a top-level network." }, 403);
    }

    const stamp = now();
    const statements = [c.env.DB.prepare("INSERT INTO networks (parent_id, name) VALUES (?, ?)").bind(parentId, name)];
    if (parentId === null) {
        // A new top-level network gets its own copies of the built-ins ("<id>@<networkId>").
        // Sub-networks use their parent's.
        statements.push(
            c.env.DB.prepare(
                `INSERT INTO themes (id, network_id, owner_id, scope, name, built_in, based_on, appearance, created_at)
                 SELECT t.id || '@' || n.id, n.id, NULL, 'network', t.name, 1, t.based_on, t.appearance, ?2
                 FROM themes t, networks n WHERE n.name = ?1 AND t.network_id = 1 AND t.built_in = 1`,
            ).bind(name, stamp),
            c.env.DB.prepare(
                `INSERT INTO locations (id, network_id, owner_id, scope, name, latitude, longitude, timezone, built_in, created_at)
                 SELECT l.id || '@' || n.id, n.id, NULL, 'network', l.name, l.latitude, l.longitude, l.timezone, 1, ?2
                 FROM locations l, networks n WHERE n.name = ?1 AND l.network_id = 1 AND l.built_in = 1`,
            ).bind(name, stamp),
        );
    }
    statements.push(
        audit(c.env.DB, { networkId: parentId, actorId: user.id, action: "network.create", detail: { name, parentId } }),
    );

    try {
        await c.env.DB.batch(statements);
    } catch (error) {
        if (isUniqueError(error)) return c.json({ message: "A network with that name already exists." }, 409);
        throw error;
    }
    const created = await c.env.DB.prepare("SELECT * FROM networks WHERE name = ?").bind(name).first();
    return c.json(toClient(created, user.is_admin ? "admin" : "moderator"), 201);
});

networks.patch("/:id", async (c) => {
    const { network, error } = await target(c);
    if (error) return error;
    const input = await body(c);
    if (!validName(input?.name)) return c.json({ message: "Name must be 1 to 100 characters." }, 400);
    const name = input.name.trim();

    try {
        await c.env.DB.batch([
            c.env.DB.prepare("UPDATE networks SET name = ? WHERE id = ?").bind(name, network.id),
            audit(c.env.DB, {
                networkId: network.id,
                actorId: c.get("user").id,
                action: "network.rename",
                detail: { from: network.name, to: name },
            }),
        ]);
    } catch (e) {
        if (isUniqueError(e)) return c.json({ message: "A network with that name already exists." }, 409);
        throw e;
    }
    return c.json({ id: network.id, name });
});

// Deletes the network and everything in it (accounts stay). Needs ?confirm=<exact network name>.
// Administrator: any network except the default. Moderator of the parent: its sub-networks.
networks.delete("/:id", async (c) => {
    const user = c.get("user");
    const { network, error } = await target(c);
    if (error) return error;
    if (network.id === 1) return c.json({ message: "The default network can't be deleted." }, 403);

    const allowed =
        user.is_admin ||
        (network.parent_id !== null &&
            atLeast((await resolveNetwork(c.env.DB, user, network.parent_id))?.role, "moderator"));
    if (!allowed) return c.json({ message: "You do not have permission to perform this action." }, 403);
    if (c.req.query("confirm") !== network.name) {
        return c.json({ message: "Add ?confirm=<the network's exact name> to delete it." }, 400);
    }

    await c.env.DB.batch([
        audit(c.env.DB, {
            networkId: null,
            actorId: user.id,
            action: "network.delete",
            detail: { id: network.id, name: network.name },
        }),
        c.env.DB.prepare("DELETE FROM networks WHERE id = ?").bind(network.id),
    ]);
    return c.json({ message: "Network deleted." });
});

// ---------- members: Administrator anywhere, Moderator in their own network (and its sub-networks) ----------

networks.get("/:id/members", async (c) => {
    const { network, error } = await target(c);
    if (error) return error;
    const { results } = await c.env.DB.prepare(
        `SELECT u.id, u.username, u.display_name, m.role, m.moderator_since
         FROM user_networks m JOIN users u ON u.id = m.user_id
         WHERE m.network_id = ? ORDER BY u.username COLLATE NOCASE`,
    )
        .bind(network.id)
        .all();
    return c.json(
        results.map((row) => ({
            id: row.id,
            username: row.username,
            displayName: row.display_name ?? row.username,
            role: row.role,
            moderatorSince: row.moderator_since,
        })),
    );
});

// Adds an existing user to the network, or changes their role in it.
networks.put("/:id/members/:userId", async (c) => {
    const actor = c.get("user");
    const { network, access, error } = await target(c);
    if (error) return error;

    const role = (await body(c))?.role;
    if (!NETWORK_ROLES.includes(role)) return c.json({ message: "Invalid role." }, 400);
    if (RANK[role] > RANK[access.role]) return c.json({ message: "You cannot grant a role above your own." }, 403);

    const member = await c.env.DB.prepare(`${TARGET_SQL} WHERE u.id = ?`)
        .bind(network.id, Number(c.req.param("userId")))
        .first();
    if (!member) return c.json({ message: "User not found." }, 404);
    if (member.is_admin) return c.json({ message: "Administrators already have access to every network." }, 400);

    if (member.role === null) {
        if (member.id === actor.id) return c.json({ message: "You cannot change your own account this way." }, 403);
    } else {
        const denied = await checkAuthority(
            c.env.DB,
            { actor, networkId: network.id, role: access.role },
            member,
            role,
        );
        if (denied) return c.json({ message: denied }, 403);
    }

    await c.env.DB.batch([
        upsertMembership(c.env.DB, member.id, network.id, role),
        bumpSync(c.env.DB, network.id, "users"),
        audit(c.env.DB, {
            networkId: network.id,
            actorId: actor.id,
            action: member.role === null ? "member.add" : "member.role",
            detail: { userId: member.id, username: member.username, role },
        }),
    ]);
    return c.json({ message: "Member saved." });
});

// Adds several existing users to the network with one role. Each user succeeds or fails on its own.
// Body: { userIds: [id], role }. Answer: { results: [{ id, username, ok, error? }] }.
networks.post("/:id/members/batch", async (c) => {
    const actor = c.get("user");
    const { network, access, error } = await target(c);
    if (error) return error;

    const { userIds, role } = (await body(c)) ?? {};
    if (!NETWORK_ROLES.includes(role)) return c.json({ message: "Invalid role." }, 400);
    if (RANK[role] > RANK[access.role]) return c.json({ message: "You cannot grant a role above your own." }, 403);
    if (!Array.isArray(userIds) || userIds.length === 0 || userIds.length > 50 || !userIds.every(Number.isInteger)) {
        return c.json({ message: "Send between 1 and 50 user ids." }, 400);
    }

    const results = [];
    const statements = [];
    for (const id of new Set(userIds)) {
        const member = await c.env.DB.prepare(`${TARGET_SQL} WHERE u.id = ?`).bind(network.id, id).first();
        if (!member) { results.push({ id, username: null, ok: false, error: "User not found." }); continue; }
        const fail = (message) => results.push({ id, username: member.username, ok: false, error: message });
        if (member.is_admin) { fail("Administrators already have access to every network."); continue; }
        if (member.role === null) {
            if (member.id === actor.id) { fail("You cannot change your own account this way."); continue; }
        } else {
            const denied = await checkAuthority(c.env.DB, { actor, networkId: network.id, role: access.role }, member, role);
            if (denied) { fail(denied); continue; }
        }
        statements.push(
            upsertMembership(c.env.DB, member.id, network.id, role),
            audit(c.env.DB, {
                networkId: network.id,
                actorId: actor.id,
                action: member.role === null ? "member.add" : "member.role",
                detail: { userId: member.id, username: member.username, role },
            }),
        );
        results.push({ id, username: member.username, ok: true });
    }
    if (statements.length > 0) await c.env.DB.batch([...statements, bumpSync(c.env.DB, network.id, "users")]);
    return c.json({ results });
});

networks.delete("/:id/members/:userId", async (c) => {
    const actor = c.get("user");
    const { network, access, error } = await target(c);
    if (error) return error;

    const member = await c.env.DB.prepare(`${TARGET_SQL} WHERE u.id = ?`)
        .bind(network.id, Number(c.req.param("userId")))
        .first();
    if (!member || member.role === null) return c.json({ message: "That user is not in this network." }, 404);
    const denied = await checkAuthority(
        c.env.DB,
        { actor, networkId: network.id, role: access.role },
        member,
        null,
    );
    if (denied) return c.json({ message: denied }, 403);

    await c.env.DB.batch([
        c.env.DB.prepare("DELETE FROM user_networks WHERE user_id = ? AND network_id = ?").bind(member.id, network.id),
        c.env.DB.prepare("DELETE FROM user_network_settings WHERE user_id = ? AND network_id = ?").bind(
            member.id,
            network.id,
        ),
        bumpSync(c.env.DB, network.id, "users"),
        audit(c.env.DB, {
            networkId: network.id,
            actorId: actor.id,
            action: "member.remove",
            detail: { userId: member.id, username: member.username },
        }),
    ]);
    return c.json({ message: "User removed from this network." });
});

export default networks;
