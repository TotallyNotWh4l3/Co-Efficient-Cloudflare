import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";

// Polling endpoint. One small query, and a 304 with no body when nothing changed.
// The client sends the ETag it last saw in If-None-Match; when the answer differs it compares
// the per-resource counters and refetches only the resources whose number moved.
// Content flows down, so a sub-network also reports its parent's counters.
const sync = new Hono();
sync.use(authenticate);

sync.get("/", async (c) => {
    const { networkId } = c.get("access");
    const network = await c.env.DB.prepare("SELECT parent_id FROM networks WHERE id = ?")
        .bind(networkId)
        .first();
    const parentId = network?.parent_id ?? null;

    const { results } = await c.env.DB.prepare(
        "SELECT network_id, resource, version FROM sync_versions WHERE network_id IN (?, ?)",
    )
        .bind(networkId, parentId ?? -1)
        .all();

    const versions = {};
    const parent = {};
    for (const row of results) {
        (row.network_id === networkId ? versions : parent)[row.resource] = row.version;
    }

    // Same counters always give the same tag.
    const tag = (map) =>
        Object.keys(map)
            .sort()
            .map((k) => `${k}=${map[k]}`)
            .join(",");
    const etag = `W/"${networkId}:${tag(versions)}|${parentId ?? 0}:${tag(parent)}"`;

    c.header("ETag", etag);
    c.header("Cache-Control", "private, no-cache");
    if ((c.req.header("If-None-Match") ?? "").split(",").some((v) => v.trim() === etag)) {
        return c.body(null, 304);
    }
    return c.json({ networkId, parentId, versions, parent });
});

export default sync;
