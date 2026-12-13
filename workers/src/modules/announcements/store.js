// D1 queries for announcements. Every change is batched with its log row and sync bump.
import { bumpSync, now } from "../../lib/sync.js";
import { shownRole } from "../../lib/content.js";

const ARCHIVE_AFTER_DAYS = 30;

export const toClient = (row) => ({
    id: row.id,
    networkId: row.network_id,
    title: row.title,
    titleJa: row.title_ja,
    content: row.content,
    contentJa: row.content_ja,
    categories: JSON.parse(row.categories),
    isPinned: Boolean(row.is_pinned),
    guestVisible: Boolean(row.guest_visible),
    authorId: row.author_id,
    author: row.author,
    authorRole: shownRole(row.author_role),
    isEdited: Boolean(row.is_edited),
    isDeleted: Boolean(row.is_deleted),
    deletedAt: row.deleted_at,
    isArchived: Boolean(row.is_archived),
    archivedAt: row.archived_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...(row.is_read === undefined ? {} : { isRead: Boolean(row.is_read) }),
});

// With `guestOnly` (a guest session), only items marked visible to guests.
export async function listActive(db, userId, networks, limit = -1, guestOnly = false) {
    const { results } = await db
        .prepare(
            `SELECT a.*, r.read_at IS NOT NULL AS is_read FROM announcements a
             LEFT JOIN announcement_reads r ON r.announcement_id = a.id AND r.user_id = ?
             WHERE a.network_id IN (?, ?) AND a.is_deleted = 0 AND a.is_archived = 0
               AND (? = 0 OR a.guest_visible = 1)
             ORDER BY a.is_pinned DESC, a.created_at DESC LIMIT ?`,
        )
        .bind(userId, ...networks, guestOnly ? 1 : 0, limit)
        .all();
    return results.map(toClient);
}

/** Inserts the announcement and returns the new row. */
export async function insert(db, networkId, fields, actor) {
    const at = now();
    const [created] = await db.batch([
        db
            .prepare(
                `INSERT INTO announcements (network_id, title, title_ja, content, content_ja, categories, is_pinned, guest_visible,
                                            author_id, author, author_role, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
            )
            .bind(
                networkId,
                fields.title,
                fields.titleJa,
                fields.content,
                fields.contentJa,
                JSON.stringify(fields.categories),
                fields.isPinned ? 1 : 0,
                fields.guestVisible ? 1 : 0,
                actor.id,
                actor.name,
                actor.role,
                at,
                at,
            ),
        db
            .prepare(
                `INSERT INTO announcement_logs (announcement_id, action, actor, before, after, created_at)
                 VALUES (last_insert_rowid(), 'create', ?, NULL, ?, ?)`,
            )
            .bind(JSON.stringify(actor), JSON.stringify(fields), at),
        bumpSync(db, networkId, "announcements"),
    ]);
    return created.results[0];
}

/** Applies `changes` (column -> value) to `before`, logs it, and returns the new row. */
export async function change(db, before, changes, action, actor) {
    const at = now();
    const next = { ...changes, updated_at: at };
    const columns = Object.keys(next); // fixed names from the routes, never from the request
    const [updated] = await db.batch([
        db
            .prepare(
                `UPDATE announcements SET ${columns.map((c) => `${c} = ?`).join(", ")}
                 WHERE id = ? AND is_deleted = 0 RETURNING *`,
            )
            .bind(...columns.map((c) => next[c]), before.id),
        db
            .prepare(
                `INSERT INTO announcement_logs (announcement_id, action, actor, before, after, created_at)
                 SELECT ?, ?, ?, ?, ?, ? WHERE changes() > 0`,
            )
            .bind(before.id, action, JSON.stringify(actor), JSON.stringify(before), JSON.stringify({ ...before, ...next }), at),
        bumpSync(db, before.network_id, "announcements"),
    ]);
    return updated.results[0] ?? null;
}

/** Cron: archives active announcements older than 30 days, in every network. */
export async function archiveStale(db) {
    const cutoff = new Date(Date.now() - ARCHIVE_AFTER_DAYS * 86_400_000).toISOString();
    const at = now();
    const stale = "is_deleted = 0 AND is_archived = 0 AND created_at <= ?";
    const actor = JSON.stringify({ id: 0, name: "System (auto-archive)", role: "system" });

    // The log rows and counters are written first, while the rows still match.
    await db.batch([
        db
            .prepare(
                `INSERT INTO announcement_logs (announcement_id, action, actor, created_at)
                 SELECT id, 'archive', ?, ? FROM announcements WHERE ${stale}`,
            )
            .bind(actor, at, cutoff),
        db
            .prepare(
                `INSERT INTO sync_versions (network_id, resource, version)
                 SELECT DISTINCT network_id, 'announcements', 1 FROM announcements WHERE ${stale}
                 ON CONFLICT(network_id, resource) DO UPDATE SET version = version + 1`,
            )
            .bind(cutoff),
        db
            .prepare(`UPDATE announcements SET is_archived = 1, archived_at = ?, updated_at = ? WHERE ${stale}`)
            .bind(at, at, cutoff),
    ]);
}
