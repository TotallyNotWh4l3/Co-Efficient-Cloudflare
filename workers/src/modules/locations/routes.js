import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/requireRole.js";
import { atLeast } from "../../lib/permissions.js";
import { visibleWhere } from "../../lib/visibility.js";
import { bumpSync, now, isUniqueError } from "../../lib/sync.js";

// Every location is refetched from Open-Meteo every 15 minutes, so the total per network is capped
// (private ones count too), and each user gets only a few private ones.
const MAX_LOCATIONS = 15;
const MAX_PRIVATE_PER_USER = 3;

const locations = new Hono();
locations.use(authenticate);

const toClient = (row) => ({
    id: row.id,
    userId: row.owner_id,
    networkId: row.network_id,
    scope: row.scope,
    name: row.name,
    latitude: row.latitude,
    longitude: row.longitude,
    timezone: row.timezone,
    builtIn: Boolean(row.built_in),
    createdAt: row.created_at,
});

const within = (value, max) =>
    value !== "" && value !== null && value !== undefined && Number.isFinite(Number(value)) && Math.abs(Number(value)) <= max;

/** With `partial`, only the fields that are present are checked (for PATCH). */
function isValid({ name, latitude, longitude, timezone }, partial = false) {
    const check = (v, test) => (v === undefined ? partial : test(v));
    return (
        check(name, (v) => typeof v === "string" && v.trim() !== "" && v.length <= 100) &&
        check(latitude, (v) => within(v, 90)) &&
        check(longitude, (v) => within(v, 180)) &&
        (timezone === undefined || (typeof timezone === "string" && timezone.length <= 64))
    );
}

locations.get("/", async (c) => {
    const where = await visibleWhere(c.env.DB, c.get("user"), c.get("access"));
    const { results } = await c.env.DB.prepare(
        `SELECT * FROM locations WHERE ${where.sql} ORDER BY built_in DESC, name`,
    )
        .bind(...where.binds)
        .all();
    // A guest session never gets exact coordinates.
    const hide = Boolean(c.get("access").session);
    return c.json(results.map((row) => (hide ? { ...toClient(row), latitude: null, longitude: null } : toClient(row))));
});

locations.post("/", requireRole("user"), async (c) => {
    const user = c.get("user");
    const { networkId, role } = c.get("access");
    const body = await c.req.json().catch(() => null);
    const { name, latitude, longitude, timezone } = body ?? {};

    if (!name || latitude === undefined || longitude === undefined) {
        return c.json({ message: "Name, latitude, and longitude are required." }, 400);
    }
    if (!isValid(body)) return c.json({ message: "Invalid name or coordinates." }, 400);

    const scope = body.scope ?? (atLeast(role, "manager") ? "network" : "private");
    if (scope !== "network" && scope !== "private") return c.json({ message: "Invalid scope." }, 400);
    if (scope === "network" && !atLeast(role, "manager")) {
        return c.json({ message: "Only managers or above can add network locations." }, 403);
    }

    const counts = await c.env.DB.prepare(
        `SELECT COUNT(*) AS total,
                COALESCE(SUM(scope = 'private' AND owner_id = ?), 0) AS mine
         FROM locations WHERE network_id = ?`,
    )
        .bind(user.id, networkId)
        .first();
    if (counts.total >= MAX_LOCATIONS) {
        return c.json({ message: `Location limit reached (${MAX_LOCATIONS}).` }, 409);
    }
    if (scope === "private" && counts.mine >= MAX_PRIVATE_PER_USER) {
        return c.json({ message: `Private location limit reached (${MAX_PRIVATE_PER_USER}).` }, 409);
    }

    const id = crypto.randomUUID();
    const statements = [
        c.env.DB.prepare(
            `INSERT INTO locations (id, network_id, owner_id, scope, name, latitude, longitude, timezone, built_in, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        ).bind(id, networkId, user.id, scope, name.trim(), Number(latitude), Number(longitude), timezone ?? "Asia/Tokyo", now()),
    ];
    if (scope === "network") statements.push(bumpSync(c.env.DB, networkId, "locations"));

    try {
        await c.env.DB.batch(statements);
    } catch (error) {
        if (isUniqueError(error)) {
            return c.json({ message: "A location with that name already exists." }, 400);
        }
        throw error;
    }
    const created = await c.env.DB.prepare("SELECT * FROM locations WHERE id = ?").bind(id).first();
    return c.json(toClient(created), 201);
});

async function loadEditable(c) {
    const user = c.get("user");
    const { networkId, role } = c.get("access");
    const row = await c.env.DB.prepare("SELECT * FROM locations WHERE id = ?")
        .bind(c.req.param("id"))
        .first();

    const seen =
        row &&
        (row.scope === "network" ||
            (row.network_id === networkId && (row.owner_id === user.id || role === "admin")));
    if (!seen) return { error: c.json({ message: "Location not found." }, 404) };

    if (row.network_id !== networkId) {
        return { error: c.json({ message: "Locations of a parent network can't be changed here." }, 403) };
    }
    if (row.scope === "private") {
        if (row.owner_id !== user.id && role !== "admin") {
            return { error: c.json({ message: "Location not found." }, 404) };
        }
    } else if (!atLeast(role, "manager")) {
        return { error: c.json({ message: "Only managers or above can change network locations." }, 403) };
    }
    return { row };
}

locations.patch("/:id", requireRole("user"), async (c) => {
    const { row, error } = await loadEditable(c);
    if (error) return error;

    const body = (await c.req.json().catch(() => null)) ?? {};
    if (!isValid(body, true)) return c.json({ message: "Invalid name or coordinates." }, 400);

    const next = {
        name: body.name === undefined ? row.name : body.name.trim(),
        latitude: body.latitude === undefined ? row.latitude : Number(body.latitude),
        longitude: body.longitude === undefined ? row.longitude : Number(body.longitude),
        timezone: body.timezone ?? row.timezone,
    };

    const statements = [
        c.env.DB.prepare(
            "UPDATE locations SET name = ?, latitude = ?, longitude = ?, timezone = ? WHERE id = ?",
        ).bind(next.name, next.latitude, next.longitude, next.timezone, row.id),
    ];
    // Cached weather belongs to the old coordinates.
    if (next.latitude !== row.latitude || next.longitude !== row.longitude) {
        statements.push(c.env.DB.prepare("DELETE FROM weather_cache WHERE location_id = ?").bind(row.id));
    }
    if (row.scope === "network") statements.push(bumpSync(c.env.DB, row.network_id, "locations"));

    try {
        await c.env.DB.batch(statements);
    } catch (error) {
        if (isUniqueError(error)) {
            return c.json({ message: "A location with that name already exists." }, 400);
        }
        throw error;
    }
    const updated = await c.env.DB.prepare("SELECT * FROM locations WHERE id = ?").bind(row.id).first();
    return c.json(toClient(updated));
});

locations.delete("/:id", requireRole("user"), async (c) => {
    const { row, error } = await loadEditable(c);
    if (error) return error;
    if (row.built_in) return c.json({ message: "Built-in locations can't be deleted." }, 403);

    const statements = [c.env.DB.prepare("DELETE FROM locations WHERE id = ?").bind(row.id)];
    if (row.scope === "network") statements.push(bumpSync(c.env.DB, row.network_id, "locations"));
    await c.env.DB.batch(statements);
    return c.json({ success: true });
});

export default locations;
