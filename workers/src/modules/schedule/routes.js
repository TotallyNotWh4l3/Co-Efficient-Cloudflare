// Same endpoints as the AWS app, except /sync (replaced by GET /api/sync).
// A sub-network lists its parent's events and tags too, but can only change its own.
import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/requireRole.js";
import { actorOf, canModify, isText, readableNetworks, shownRole } from "../../lib/content.js";
import { atLeast } from "../../lib/permissions.js";
import { bumpSync, now } from "../../lib/sync.js";

// Used for "today" when the client does not send its own date.
const DEFAULT_TIMEZONE = "Asia/Tokyo";
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}(:\d{2})?$/;
const END_ERROR = "End must not be before start.";

const schedule = new Hono();
schedule.use(authenticate);

const networksOf = (c) => readableNetworks(c.env.DB, c.get("access").networkId);
const today = (c) => {
    const asked = c.req.query("date");
    return DATE.test(asked ?? "") ? asked : new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TIMEZONE }).format(new Date());
};

const toClient = (row) => ({
    id: row.id,
    networkId: row.network_id,
    title: row.title,
    subtitle: row.subtitle,
    description: row.description,
    eventDate: row.event_date,
    eventTime: row.event_time,
    endDate: row.end_date,
    endTime: row.end_time,
    tags: JSON.parse(row.tags),
    guestVisible: Boolean(row.guest_visible),
    authorId: row.author_id,
    author: row.author,
    authorRole: shownRole(row.author_role),
    isEdited: Boolean(row.is_edited),
    isDeleted: Boolean(row.is_deleted),
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
});

/** `condition` is fixed SQL from this file; its values go in `binds`. */
async function list(c, condition = "1", binds = [], limit = -1) {
    const { results } = await c.env.DB.prepare(
        `SELECT * FROM schedule_items WHERE network_id IN (?, ?) AND is_deleted = 0
           AND (? = 0 OR guest_visible = 1) AND (${condition})
         ORDER BY event_date, event_time, id LIMIT ?`,
    )
        // A guest session sees only events marked visible to guests.
        .bind(...(await networksOf(c)), c.get("access").session ? 1 : 0, ...binds, limit)
        .all();
    return c.json(results.map(toClient));
}

schedule.get("/", (c) => list(c));
schedule.get("/today", (c) => list(c, "event_date <= ? AND end_date >= ?", [today(c), today(c)]));
schedule.get("/upcoming", (c) => {
    const limit = Number(c.req.query("limit"));
    return list(c, "event_date >= ?", [today(c)], Number.isInteger(limit) && limit > 0 ? limit : -1);
});
schedule.get("/range", (c) => {
    const { start, end } = c.req.query();
    if (!DATE.test(start ?? "") || !DATE.test(end ?? "")) {
        return c.json({ message: "start and end query params are required." }, 400);
    }
    return list(c, "event_date <= ? AND end_date >= ?", [end, start]);
});

// ---------- tags ----------

schedule.get("/tags", async (c) => {
    const [own, parent] = await networksOf(c);
    const { results } = await c.env.DB.prepare(
        "SELECT * FROM schedule_tags WHERE network_id IN (?, ?) ORDER BY created_at",
    )
        .bind(own, parent)
        .all();
    // A tag of this network replaces the parent's tag with the same id.
    const tags = new Map();
    for (const row of results.sort((a, b) => (a.network_id === own) - (b.network_id === own))) {
        const { network_id: networkId, ...tag } = row;
        tags.set(tag.id, { ...tag, networkId });
    }
    return c.json([...tags.values()].sort((a, b) => a.created_at.localeCompare(b.created_at)));
});

schedule.post("/tags", requireRole("manager"), async (c) => {
    const { id, color } = (await c.req.json().catch(() => null)) ?? {};
    if (!isText(id, 40) || !isText(color, 40) || !id.trim() || !color.trim()) {
        return c.json({ message: "Tag id and color are required." }, 400);
    }
    const { networkId } = c.get("access");
    const at = now();
    const [saved] = await c.env.DB.batch([
        c.env.DB.prepare(
            `INSERT INTO schedule_tags (network_id, id, color, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(network_id, id) DO UPDATE SET color = excluded.color, updated_at = excluded.updated_at
             RETURNING id, color, created_at, updated_at`,
        ).bind(networkId, id.trim(), color.trim(), at, at),
        bumpSync(c.env.DB, networkId, "scheduleTags"),
    ]);
    return c.json(saved.results[0], 201);
});

schedule.delete("/tags/:id", requireRole("manager"), async (c) => {
    const { networkId } = c.get("access");
    const [removed] = await c.env.DB.batch([
        c.env.DB.prepare("DELETE FROM schedule_tags WHERE network_id = ? AND id = ?").bind(networkId, c.req.param("id")),
        bumpSync(c.env.DB, networkId, "scheduleTags"),
    ]);
    return removed.meta.changes ? c.json({ success: true }) : c.json({ message: "Tag not found." }, 404);
});

// ---------- events ----------

/** Merges the request over `base` and checks the result. Returns { event } or { message }. */
function readEvent(body, base = {}) {
    const text = (key, max) => {
        const value = body[key] ?? base[key] ?? null;
        return value === null || isText(value, max) ? value || null : undefined;
    };
    const title = body.title ?? base.title;
    const subtitle = text("subtitle", 200);
    const description = text("description", 5000);
    const eventDate = body.eventDate || base.eventDate;
    const eventTime = body.eventTime || base.eventTime;
    const endDate = body.endDate || base.endDate || eventDate;
    const endTime = body.endTime || base.endTime || eventTime;
    const tags = body.tags ?? base.tags ?? [];

    if (!isText(title, 200) || !title.trim() || !eventDate || !eventTime) {
        return { message: "Title, event date, and event time are required." };
    }
    const valid =
        DATE.test(eventDate) &&
        DATE.test(endDate) &&
        TIME.test(eventTime) &&
        TIME.test(endTime) &&
        subtitle !== undefined &&
        description !== undefined &&
        Array.isArray(tags) &&
        tags.length <= 10 &&
        tags.every((t) => isText(t, 40));
    if (!valid) return { message: "Invalid event." };
    if (`${endDate}T${endTime}` < `${eventDate}T${eventTime}`) return { message: END_ERROR };

    return { event: { title, subtitle, description, eventDate, eventTime, endDate, endTime, tags } };
}

const values = (e) => [
    e.title,
    e.subtitle,
    e.description,
    e.eventDate,
    e.eventTime,
    e.endDate,
    e.endTime,
    JSON.stringify(e.tags),
];

schedule.post("/", requireRole("user"), async (c) => {
    const body = (await c.req.json().catch(() => null)) ?? {};
    const { event, message } = readEvent(body);
    if (message) return c.json({ message }, 400);

    const access = c.get("access");
    // Only Managers and above decide what guests see.
    const guestVisible = atLeast(access.role, "manager") && Boolean(body.guestVisible) ? 1 : 0;
    const actor = actorOf(c.get("user"), access);
    const at = now();
    const [created] = await c.env.DB.batch([
        c.env.DB.prepare(
            `INSERT INTO schedule_items (title, subtitle, description, event_date, event_time, end_date, end_time, tags, guest_visible,
                                         network_id, author_id, author, author_role, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
        ).bind(...values(event), guestVisible, access.networkId, actor.id, actor.name, actor.role, at, at),
        bumpSync(c.env.DB, access.networkId, "schedule"),
    ]);
    return c.json(toClient(created.results[0]), 201);
});

/** The event for :id if the user may change it. Returns { row } or { error }. */
async function loadEditable(c) {
    const access = c.get("access");
    const row = await c.env.DB.prepare(
        "SELECT * FROM schedule_items WHERE id = ? AND network_id IN (?, ?) AND is_deleted = 0",
    )
        .bind(Number(c.req.param("id")), ...(await networksOf(c)))
        .first();
    if (!row) return { error: c.json({ message: "Event not found." }, 404) };
    if (row.network_id !== access.networkId || !canModify(c.get("user"), access, row)) {
        return { error: c.json({ message: "You don't have permission to change this event." }, 403) };
    }
    return { row };
}

schedule.patch("/:id", requireRole("user"), async (c) => {
    const { row, error } = await loadEditable(c);
    if (error) return error;

    const body = (await c.req.json().catch(() => null)) ?? {};
    const { event, message } = readEvent(body, toClient(row));
    if (message) return c.json({ message }, 400);
    const guestVisible =
        body.guestVisible !== undefined && atLeast(c.get("access").role, "manager")
            ? Number(Boolean(body.guestVisible))
            : row.guest_visible;

    const [updated] = await c.env.DB.batch([
        c.env.DB.prepare(
            `UPDATE schedule_items SET title = ?, subtitle = ?, description = ?, event_date = ?, event_time = ?,
                    end_date = ?, end_time = ?, tags = ?, guest_visible = ?, is_edited = 1, updated_at = ?
             WHERE id = ? AND is_deleted = 0 RETURNING *`,
        ).bind(...values(event), guestVisible, now(), row.id),
        bumpSync(c.env.DB, row.network_id, "schedule"),
    ]);
    return updated.results[0]
        ? c.json(toClient(updated.results[0]))
        : c.json({ message: "Event not found." }, 404);
});

schedule.delete("/:id", requireRole("user"), async (c) => {
    const { row, error } = await loadEditable(c);
    if (error) return error;

    const at = now();
    await c.env.DB.batch([
        c.env.DB.prepare("UPDATE schedule_items SET is_deleted = 1, deleted_at = ?, updated_at = ? WHERE id = ?").bind(at, at, row.id),
        bumpSync(c.env.DB, row.network_id, "schedule"),
    ]);
    return c.json({ success: true });
});

export default schedule;
