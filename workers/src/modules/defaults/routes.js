import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/requireRole.js";
import { visibleWhere } from "../../lib/visibility.js";
import { readLayout } from "../../lib/screenLayout.js";
import { loadNetworkDefaults } from "../../lib/networkDefaults.js";
import { audit } from "../../lib/audit.js";
import { now } from "../../lib/sync.js";

// Administrator only. Sets what a person without their own choice starts with in the active
// network: the theme and the desktop dashboard layout. Nothing is copied into anyone's own
// settings; people who already chose keep their choice, everyone else follows the default.
const defaults = new Hono();
defaults.use(authenticate);
defaults.use(requireRole("admin"));

const summary = (row) => {
    const layout = row?.layout ? JSON.parse(row.layout) : null;
    return {
        themeId: row?.theme_id ?? null,
        layout: layout
            ? { name: layout.name, columns: layout.columns, rows: layout.rows, modules: layout.modules.length }
            : null,
        updatedAt: row?.updated_at ?? null,
    };
};

defaults.get("/", async (c) => {
    const { networkId } = c.get("access");
    const own = await c.env.DB.prepare("SELECT 1 FROM network_defaults WHERE network_id = ?").bind(networkId).first();
    const row = await loadNetworkDefaults(c.env.DB, networkId);
    return c.json({ ...summary(row), inherited: Boolean(row) && !own });
});

// Body: { themeId?: string | null, layout?: "mine" | null }. A missing key is left unchanged,
// null goes back to the built-in default.
defaults.put("/", async (c) => {
    const user = c.get("user");
    const { networkId } = c.get("access");
    const body = await c.req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return c.json({ message: "Invalid request." }, 400);
    }

    const current = await c.env.DB.prepare("SELECT theme_id, layout FROM network_defaults WHERE network_id = ?")
        .bind(networkId)
        .first();
    let themeId = current?.theme_id ?? null;
    let layout = current?.layout ?? null;

    if ("themeId" in body) {
        if (body.themeId === null) {
            themeId = null;
        } else {
            // Only a network-wide theme can be the default; private themes belong to one person.
            const where = await visibleWhere(c.env.DB, user, c.get("access"));
            const found = await c.env.DB.prepare(`SELECT 1 FROM themes WHERE id = ? AND scope = 'network' AND ${where.sql}`)
                .bind(String(body.themeId), ...where.binds)
                .first();
            if (!found) return c.json({ message: "Unknown theme." }, 400);
            themeId = String(body.themeId);
        }
    }

    if ("layout" in body) {
        if (body.layout === null) {
            layout = null;
        } else if (body.layout === "mine") {
            const result = await readLayout(c.env.DB, user, networkId, "mine");
            if (result.error) return c.json({ message: result.error }, 400);
            layout = JSON.stringify(result.layout);
        } else {
            return c.json({ message: "layout must be \"mine\" or null." }, 400);
        }
    }

    const stamp = now();
    await c.env.DB.batch([
        c.env.DB.prepare(
            `INSERT INTO network_defaults (network_id, theme_id, layout, updated_at) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(network_id) DO UPDATE SET theme_id = ?2, layout = ?3, updated_at = ?4`,
        ).bind(networkId, themeId, layout, stamp),
        audit(c.env.DB, {
            networkId,
            actorId: user.id,
            action: "network.defaults",
            detail: { themeId, layout: layout !== null },
        }),
    ]);

    const row = await loadNetworkDefaults(c.env.DB, networkId);
    return c.json({ ...summary(row), inherited: false });
});

export default defaults;
