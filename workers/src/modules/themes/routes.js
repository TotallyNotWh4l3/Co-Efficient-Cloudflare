import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/requireRole.js";
import { atLeast } from "../../lib/permissions.js";
import { visibleWhere } from "../../lib/visibility.js";
import { bumpSync, now, isUniqueError } from "../../lib/sync.js";

const MAX_PRIVATE_PER_USER = 20;
const MAX_APPEARANCE_BYTES = 20 * 1024;

const themes = new Hono();
themes.use(authenticate);

const toClient = (row) => ({
    id: row.id,
    userId: row.owner_id,
    networkId: row.network_id,
    scope: row.scope,
    name: row.name,
    builtIn: Boolean(row.built_in),
    basedOn: row.based_on,
    appearance: JSON.parse(row.appearance),
    createdAt: row.created_at,
});

const validName = (name) => typeof name === "string" && name.trim() !== "" && name.length <= 100;
const validAppearance = (a) =>
    a && typeof a === "object" && !Array.isArray(a) && JSON.stringify(a).length <= MAX_APPEARANCE_BYTES;

themes.get("/", async (c) => {
    const where = await visibleWhere(c.env.DB, c.get("user"), c.get("access"));
    const { results } = await c.env.DB.prepare(
        `SELECT * FROM themes WHERE ${where.sql} ORDER BY built_in DESC, name`,
    )
        .bind(...where.binds)
        .all();
    return c.json(results.map(toClient));
});

themes.post("/", requireRole("user"), async (c) => {
    const user = c.get("user");
    const { networkId, role } = c.get("access");
    const body = await c.req.json().catch(() => null);
    const { name, basedOn, appearance } = body ?? {};

    if (!validName(name) || !validAppearance(appearance)) {
        return c.json({ message: "Name and appearance are required." }, 400);
    }

    // Managers and above create network-wide themes by default; users can only make private ones.
    const scope = body.scope ?? (atLeast(role, "manager") ? "network" : "private");
    if (scope !== "network" && scope !== "private") {
        return c.json({ message: "Invalid scope." }, 400);
    }
    if (scope === "network" && !atLeast(role, "manager")) {
        return c.json({ message: "Only managers or above can create network themes." }, 403);
    }

    if (scope === "private") {
        const { n } = await c.env.DB.prepare(
            "SELECT COUNT(*) AS n FROM themes WHERE network_id = ? AND owner_id = ? AND scope = 'private'",
        )
            .bind(networkId, user.id)
            .first();
        if (n >= MAX_PRIVATE_PER_USER) {
            return c.json({ message: `Private theme limit reached (${MAX_PRIVATE_PER_USER}).` }, 409);
        }
    }

    const id = crypto.randomUUID();
    const statements = [
        c.env.DB.prepare(
            `INSERT INTO themes (id, network_id, owner_id, scope, name, built_in, based_on, appearance, created_at)
             VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`,
        ).bind(
            id,
            networkId,
            user.id,
            scope,
            name.trim(),
            typeof basedOn === "string" ? basedOn : null,
            JSON.stringify(appearance),
            now(),
        ),
    ];
    if (scope === "network") statements.push(bumpSync(c.env.DB, networkId, "themes"));

    try {
        await c.env.DB.batch(statements);
    } catch (error) {
        if (isUniqueError(error)) return c.json({ message: "Theme id already exists." }, 409);
        throw error;
    }
    const created = await c.env.DB.prepare("SELECT * FROM themes WHERE id = ?").bind(id).first();
    return c.json(toClient(created), 201);
});

/** Loads a theme the caller may change, or returns a Response explaining why not. */
async function loadEditable(c) {
    const user = c.get("user");
    const { networkId, role } = c.get("access");
    const row = await c.env.DB.prepare("SELECT * FROM themes WHERE id = ?").bind(c.req.param("id")).first();

    // Another network's theme, or someone else's private theme, does not exist for this caller.
    const seen =
        row &&
        (row.scope === "network" ||
            (row.network_id === networkId && (row.owner_id === user.id || role === "admin")));
    if (!seen) return { error: c.json({ message: "Theme not found." }, 404) };

    if (row.network_id !== networkId) {
        return { error: c.json({ message: "Themes of a parent network can't be changed here." }, 403) };
    }
    if (row.scope === "private") {
        if (row.owner_id !== user.id && role !== "admin") {
            return { error: c.json({ message: "Theme not found." }, 404) };
        }
    } else if (!atLeast(role, "manager")) {
        return { error: c.json({ message: "Only managers or above can change network themes." }, 403) };
    }
    return { row };
}

themes.patch("/:id", requireRole("user"), async (c) => {
    const { row, error } = await loadEditable(c);
    if (error) return error;
    if (row.built_in && c.get("access").role !== "admin") {
        return c.json({ message: "Built-in themes can only be edited by an admin." }, 403);
    }

    const body = await c.req.json().catch(() => null);
    const name = body?.name === undefined ? row.name : body.name;
    const appearance = body?.appearance === undefined ? JSON.parse(row.appearance) : body.appearance;
    if (body?.name === undefined && body?.appearance === undefined) {
        return c.json({ message: "Nothing to update." }, 400);
    }
    if (!validName(name) || !validAppearance(appearance)) {
        return c.json({ message: "Invalid name or appearance." }, 400);
    }

    const statements = [
        c.env.DB.prepare("UPDATE themes SET name = ?, appearance = ? WHERE id = ?").bind(
            name.trim(),
            JSON.stringify(appearance),
            row.id,
        ),
    ];
    if (row.scope === "network") statements.push(bumpSync(c.env.DB, row.network_id, "themes"));
    await c.env.DB.batch(statements);

    const updated = await c.env.DB.prepare("SELECT * FROM themes WHERE id = ?").bind(row.id).first();
    return c.json(toClient(updated));
});

themes.delete("/:id", requireRole("user"), async (c) => {
    const { row, error } = await loadEditable(c);
    if (error) return error;
    if (row.built_in) return c.json({ message: "Built-in themes can't be deleted." }, 403);

    const statements = [c.env.DB.prepare("DELETE FROM themes WHERE id = ?").bind(row.id)];
    if (row.scope === "network") statements.push(bumpSync(c.env.DB, row.network_id, "themes"));
    await c.env.DB.batch(statements);
    return c.json({ success: true });
});

export default themes;
