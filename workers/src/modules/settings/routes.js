import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/requireRole.js";
import { visibleWhere } from "../../lib/visibility.js";
import { now } from "../../lib/sync.js";
import { loadNetworkDefaults } from "../../lib/networkDefaults.js";
import { DEFAULT_SETTINGS } from "../../../../shared/constants/defaults/defaultSettings.js";

// The frontend still reads and writes one settings object. It is split on the way in:
//   preferences.language                  -> user_settings.language (per user)
//   preferences.appearance.currentTheme   -> user_network_settings.theme_id (per user per network)
//   preferences.locationId                -> user_network_settings.location_id (per user per network)
//   everything else                       -> user_settings.data
// and put back together on the way out.
const MAX_BYTES = 64 * 1024;
const LANGUAGES = ["en", "ja"];

// A network created later has its own copies of the built-ins ("<id>@<networkId>"), and a
// sub-network uses its parent's. Maps a built-in id to the copy this network can see.
async function builtInFor(db, table, id, networkId) {
    const found = await db
        .prepare(
            `SELECT id FROM ${table}
             WHERE built_in = 1
               AND network_id IN (?2, COALESCE((SELECT parent_id FROM networks WHERE id = ?2), -1))
               AND (id = ?1 OR id = ?1 || '@' || network_id)
             ORDER BY network_id = ?2 DESC LIMIT 1`,
        )
        .bind(id, networkId)
        .first();
    return found?.id ?? id;
}

const settings = new Hono();
settings.use(authenticate);

settings.get("/", async (c) => {
    const user = c.get("user");
    const { networkId } = c.get("access");

    const row = await c.env.DB.prepare("SELECT language, data FROM user_settings WHERE user_id = ?")
        .bind(user.id)
        .first();
    const perNetwork = await c.env.DB.prepare(
        "SELECT theme_id, location_id FROM user_network_settings WHERE user_id = ? AND network_id = ?",
    )
        .bind(user.id, networkId)
        .first();

    // A user who has never saved gets the defaults (nothing is written, so guests work too).
    const data = row ? JSON.parse(row.data) : structuredClone(DEFAULT_SETTINGS);
    const preferences = { ...data.preferences, language: row?.language ?? data.preferences.language };
    if (perNetwork?.location_id) preferences.locationId = perNetwork.location_id;
    if (perNetwork?.theme_id) {
        preferences.appearance = { ...preferences.appearance, currentTheme: perNetwork.theme_id };
    }
    if (!perNetwork?.location_id && preferences.locationId) {
        preferences.locationId = await builtInFor(c.env.DB, "locations", preferences.locationId, networkId);
    }
    if (!perNetwork?.theme_id) {
        // Nobody chose a theme here yet: the Administrator's default for this network, else the built-in one.
        const networkDefault = (await loadNetworkDefaults(c.env.DB, networkId))?.theme_id;
        const builtIn =
            preferences.appearance?.currentTheme ?? DEFAULT_SETTINGS.preferences.appearance.currentTheme;
        const currentTheme = networkDefault ?? (await builtInFor(c.env.DB, "themes", builtIn, networkId));
        preferences.appearance = { ...preferences.appearance, currentTheme };
    }
    return c.json({ ...data, preferences });
});

settings.put("/", requireRole("user"), async (c) => {
    const user = c.get("user");
    const { networkId } = c.get("access");

    const text = await c.req.text();
    if (text.length > MAX_BYTES) return c.json({ message: "Settings are too large." }, 413);

    let body;
    try {
        body = JSON.parse(text);
    } catch {
        body = null;
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return c.json({ message: "Settings must be an object." }, 400);
    }

    const preferences = { ...body.preferences };
    const language = preferences.language;
    const themeId = preferences.appearance?.currentTheme ?? null;
    const locationId = preferences.locationId ?? null;

    if (language !== undefined && !LANGUAGES.includes(language)) {
        return c.json({ message: "Unsupported language." }, 400);
    }

    // The chosen theme and location must be ones this user can actually see in this network.
    for (const [table, id] of [["themes", themeId], ["locations", locationId]]) {
        if (id === null) continue;
        const where = await visibleWhere(c.env.DB, user, c.get("access"));
        const found = await c.env.DB.prepare(`SELECT 1 FROM ${table} WHERE id = ? AND ${where.sql}`)
            .bind(id, ...where.binds)
            .first();
        if (!found) return c.json({ message: `Unknown ${table.slice(0, -1)}.` }, 400);
    }

    delete preferences.language;
    delete preferences.locationId;
    if (preferences.appearance) {
        preferences.appearance = { ...preferences.appearance };
        delete preferences.appearance.currentTheme;
    }
    const data = JSON.stringify({ ...body, preferences });
    const stamp = now();

    const statements = [
        c.env.DB.prepare(
            `INSERT INTO user_settings (user_id, language, data, updated_at) VALUES (?1, COALESCE(?2, 'en'), ?3, ?4)
             ON CONFLICT(user_id) DO UPDATE SET
                 language = COALESCE(?2, language), data = ?3, updated_at = ?4`,
        ).bind(user.id, language ?? null, data, stamp),
    ];
    if (themeId || locationId) {
        statements.push(
            c.env.DB.prepare(
                `INSERT INTO user_network_settings (user_id, network_id, theme_id, location_id, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5)
                 ON CONFLICT(user_id, network_id) DO UPDATE SET
                     theme_id = COALESCE(?3, theme_id), location_id = COALESCE(?4, location_id), updated_at = ?5`,
            ).bind(user.id, networkId, themeId, locationId, stamp),
        );
    }
    await c.env.DB.batch(statements);
    return c.json({ success: true });
});

export default settings;
