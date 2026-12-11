// Timetables, stored per network in D1 (the AWS app read JSON files).
// A sub-network also sees its parent's stops; its own stop with the same id replaces the parent's.
import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/requireRole.js";
import { readableNetworks } from "../../lib/content.js";
import { bumpSync, now } from "../../lib/sync.js";
import { transitFileSchema } from "./schema.js";

const MAX_STOPS_PER_UPLOAD = 20;

const transit = new Hono();
transit.use(authenticate);

async function visibleStops(c, id = null) {
    const [own, parent] = await readableNetworks(c.env.DB, c.get("access").networkId);
    const { results } = await c.env.DB.prepare(
        `SELECT network_id, data FROM transit_stops
         WHERE network_id IN (?1, ?2) AND (?3 IS NULL OR id = ?3)
         ORDER BY network_id = ?1, id`,
    )
        .bind(own, parent, id)
        .all();
    // Own rows come last, so they win over the parent's.
    const stops = new Map();
    for (const row of results) {
        const stop = JSON.parse(row.data);
        stops.set(stop.id, stop);
    }
    return [...stops.values()];
}

transit.get("/stops", async (c) =>
    c.json(
        (await visibleStops(c)).map((s) => ({
            id: s.id,
            type: s.type,
            name: s.name,
            directions: s.directions.map((d) => ({ id: d.id, label: d.label })),
        })),
    ),
);

transit.get("/stops/:id", async (c) => {
    const [stop] = await visibleStops(c, c.req.param("id"));
    return stop ? c.json(stop) : c.json({ message: "Stop not found." }, 404);
});

// Invalid uploads are rejected by PUT, so there are never stored errors. Kept for the old frontend.
transit.get("/errors", requireRole("manager"), (c) => c.json([]));

// Body: one timetable file ({ version: 2, stops: [...] }). Adds or replaces those stops.
transit.put("/stops", requireRole("manager"), async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!body) return c.json({ message: "The body is not valid JSON." }, 400);

    const parsed = transitFileSchema.safeParse(body);
    if (!parsed.success) {
        return c.json(
            {
                message: "Invalid timetable.",
                errors: parsed.error.issues.slice(0, 20).map((i) => ({ where: i.path.join("."), message: i.message })),
            },
            400,
        );
    }

    const { stops } = parsed.data;
    const ids = stops.map((s) => s.id);
    if (ids.length > MAX_STOPS_PER_UPLOAD || new Set(ids).size !== ids.length) {
        return c.json({ message: `Send up to ${MAX_STOPS_PER_UPLOAD} stops with different ids.` }, 400);
    }

    const { networkId } = c.get("access");
    const at = now();
    for (const stop of stops) {
        for (const direction of stop.directions) {
            for (const service of direction.services) {
                for (const table of service.timetables) {
                    table.departures.sort((a, b) => a.time.localeCompare(b.time));
                }
            }
        }
    }

    await c.env.DB.batch([
        ...stops.map((stop) =>
            c.env.DB.prepare(
                `INSERT INTO transit_stops (network_id, id, data, updated_at) VALUES (?, ?, ?, ?)
                 ON CONFLICT(network_id, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
            ).bind(networkId, stop.id, JSON.stringify(stop), at),
        ),
        bumpSync(c.env.DB, networkId, "transit"),
    ]);
    return c.json({ saved: ids });
});

transit.delete("/stops/:id", requireRole("manager"), async (c) => {
    const { networkId } = c.get("access");
    const [removed] = await c.env.DB.batch([
        c.env.DB.prepare("DELETE FROM transit_stops WHERE network_id = ? AND id = ?").bind(networkId, c.req.param("id")),
        bumpSync(c.env.DB, networkId, "transit"),
    ]);
    return removed.meta.changes ? c.json({ success: true }) : c.json({ message: "Stop not found." }, 404);
});

export default transit;
