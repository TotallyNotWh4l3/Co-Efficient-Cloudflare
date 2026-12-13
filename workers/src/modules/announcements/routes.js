// Same endpoints as the AWS app, except /sync (replaced by GET /api/sync).
// A sub-network lists its parent's announcements too, but can only change its own.
import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/requireRole.js";
import { atLeast } from "../../lib/permissions.js";
import { actorOf, canModify, isText, readableNetworks } from "../../lib/content.js";
import { change, insert, listActive, toClient } from "./store.js";
import { now } from "../../lib/sync.js";

const DUPLICATE_COOLDOWN_MS = 30_000;
const MAX_POSTS_PER_MINUTE = 5;

const announcements = new Hono();
announcements.use(authenticate);

const networksOf = (c) => readableNetworks(c.env.DB, c.get("access").networkId);
// A guest session sees only items marked visible to guests, and never the archive.
const guestOnly = (c) => Boolean(c.get("access").session);
const notFound = (c) => c.json({ message: "Announcement not found." }, 404);
const forbidden = (c, message) => c.json({ message }, 403);

/** With `partial`, only the fields that are present are checked. */
function isValid(body, partial = false) {
    const text = (v, max) => (v === undefined ? partial : isText(v, max) && v.trim() !== "");
    const optional = (v, max) => v === undefined || v === null || isText(v, max);
    return (
        text(body.title, 200) &&
        text(body.content, 5000) &&
        optional(body.titleJa, 200) &&
        optional(body.contentJa, 5000) &&
        (body.categories === undefined ||
            (Array.isArray(body.categories) &&
                body.categories.length <= 10 &&
                body.categories.every((x) => isText(x, 40))))
    );
}

/** The row for :id if it is visible here, else null. */
async function find(c) {
    const networks = await networksOf(c);
    return c.env.DB.prepare("SELECT * FROM announcements WHERE id = ? AND network_id IN (?, ?) AND is_deleted = 0")
        .bind(Number(c.req.param("id")), ...networks)
        .first();
}

announcements.get("/", async (c) =>
    c.json(await listActive(c.env.DB, c.get("user").id, await networksOf(c), -1, guestOnly(c))),
);

announcements.get("/recent", async (c) =>
    c.json(await listActive(c.env.DB, c.get("user").id, await networksOf(c), 5, guestOnly(c))),
);

announcements.get("/archive", async (c) => {
    if (guestOnly(c)) return c.json([]);
    const { results } = await c.env.DB.prepare(
        `SELECT * FROM announcements WHERE network_id IN (?, ?) AND is_deleted = 0 AND is_archived = 1
         ORDER BY archived_at DESC LIMIT 500`,
    )
        .bind(...(await networksOf(c)))
        .all();
    return c.json(results.map(toClient));
});

announcements.get("/unread-count", async (c) => {
    if (guestOnly(c)) return c.json({ count: 0 });
    const row = await c.env.DB.prepare(
        `SELECT COUNT(*) AS count FROM announcements a
         WHERE a.network_id IN (?, ?) AND a.is_deleted = 0 AND a.is_archived = 0
           AND NOT EXISTS (SELECT 1 FROM announcement_reads r WHERE r.announcement_id = a.id AND r.user_id = ?)`,
    )
        .bind(...(await networksOf(c)), c.get("user").id)
        .first();
    return c.json({ count: row.count });
});

announcements.get("/:id/logs", requireRole("admin"), async (c) => {
    const { results } = await c.env.DB.prepare(
        "SELECT * FROM announcement_logs WHERE announcement_id = ? ORDER BY id",
    )
        .bind(Number(c.req.param("id")))
        .all();
    const parse = (v) => (v ? JSON.parse(v) : null);
    return c.json(
        results.map((r) => ({
            id: r.id,
            announcementId: r.announcement_id,
            action: r.action,
            actor: parse(r.actor),
            before: parse(r.before),
            after: parse(r.after),
            createdAt: r.created_at,
        })),
    );
});

// Guests are read-only: nothing is stored for them.
announcements.post("/:id/read", async (c) => {
    const row = await find(c);
    if (!row) return notFound(c);
    if (atLeast(c.get("access").role, "user")) {
        await c.env.DB.prepare(
            "INSERT OR IGNORE INTO announcement_reads (user_id, announcement_id, read_at) VALUES (?, ?, ?)",
        )
            .bind(c.get("user").id, row.id, now())
            .run();
    }
    return c.json({ success: true });
});

announcements.post("/", requireRole("user"), async (c) => {
    const user = c.get("user");
    const access = c.get("access");
    const body = (await c.req.json().catch(() => null)) ?? {};
    if (!isValid(body)) return c.json({ message: "Title and content are required." }, 400);

    const recent = await c.env.DB.prepare(
        `SELECT COUNT(*) AS posts, COALESCE(SUM(title = ? AND content = ? AND created_at > ?), 0) AS same
         FROM announcements WHERE network_id = ? AND author_id = ? AND created_at > ?`,
    )
        .bind(
            body.title,
            body.content,
            new Date(Date.now() - DUPLICATE_COOLDOWN_MS).toISOString(),
            access.networkId,
            user.id,
            new Date(Date.now() - 60_000).toISOString(),
        )
        .first();
    if (recent.same > 0) {
        return c.json({ message: "You just posted this exact announcement — wait a bit before repeating it." }, 429);
    }
    if (recent.posts >= MAX_POSTS_PER_MINUTE) {
        return c.json({ message: "Too many announcements posted — slow down and try again shortly." }, 429);
    }

    const categories = body.categories?.length ? body.categories : ["general"];
    const row = await insert(
        c.env.DB,
        access.networkId,
        {
            title: body.title,
            titleJa: body.titleJa || body.title,
            content: body.content,
            contentJa: body.contentJa || body.content,
            categories,
            isPinned: categories.includes("urgent") || Boolean(body.isPinned),
            // Only Managers and above decide what guests see.
            guestVisible: atLeast(access.role, "manager") && Boolean(body.guestVisible),
        },
        actorOf(user, access),
    );
    return c.json(toClient(row), 201);
});

/** Loads :id and checks it belongs to this network. Returns { row } or { error }. */
async function loadOwnNetwork(c) {
    const row = await find(c);
    if (!row) return { error: notFound(c) };
    if (row.network_id !== c.get("access").networkId) {
        return { error: forbidden(c, "Announcements of a parent network can't be changed here.") };
    }
    return { row };
}

announcements.patch("/:id", requireRole("user"), async (c) => {
    const { row, error } = await loadOwnNetwork(c);
    if (error) return error;
    if (!canModify(c.get("user"), c.get("access"), row)) return forbidden(c, "You can't edit this announcement.");

    const body = (await c.req.json().catch(() => null)) ?? {};
    if (!isValid(body, true)) return c.json({ message: "Invalid announcement." }, 400);

    const categories = body.categories ?? JSON.parse(row.categories);
    const saved = await change(
        c.env.DB,
        row,
        {
            title: body.title ?? row.title,
            title_ja: body.titleJa ?? row.title_ja,
            content: body.content ?? row.content,
            content_ja: body.contentJa ?? row.content_ja,
            categories: JSON.stringify(categories),
            is_pinned: body.categories?.includes("urgent") || (body.isPinned ?? row.is_pinned) ? 1 : 0,
            is_edited: 1,
            guest_visible:
                body.guestVisible !== undefined && atLeast(c.get("access").role, "manager")
                    ? Number(Boolean(body.guestVisible))
                    : row.guest_visible,
        },
        "edit",
        actorOf(c.get("user"), c.get("access")),
    );
    return saved ? c.json(toClient(saved)) : notFound(c);
});

announcements.delete("/:id", requireRole("user"), async (c) => {
    const { row, error } = await loadOwnNetwork(c);
    if (error) return error;
    if (!canModify(c.get("user"), c.get("access"), row)) return forbidden(c, "You can't delete this announcement.");

    await change(c.env.DB, row, { is_deleted: 1, deleted_at: now() }, "delete", actorOf(c.get("user"), c.get("access")));
    return c.json({ success: true });
});

// Manual archive and restore: manager or above.
const setArchived = (archived) => async (c) => {
    const { row, error } = await loadOwnNetwork(c);
    if (error) return error;
    if (Boolean(row.is_archived) === archived) return notFound(c);

    const saved = await change(
        c.env.DB,
        row,
        { is_archived: archived ? 1 : 0, archived_at: archived ? now() : null },
        archived ? "archive" : "restore",
        actorOf(c.get("user"), c.get("access")),
    );
    return saved ? c.json(toClient(saved)) : notFound(c);
};
announcements.post("/:id/archive", requireRole("manager"), setArchived(true));
announcements.post("/:id/restore", requireRole("manager"), setArchived(false));

export default announcements;
