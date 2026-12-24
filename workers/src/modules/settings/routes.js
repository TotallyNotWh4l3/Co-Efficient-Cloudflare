import { applyPersonalChanges, DefaultsConflict } from "../../../../shared/modules/personalDefaults.mjs";
import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/requireRole.js";
import { visibleWhere, visibleThemeWhere } from "../../lib/visibility.js";
import { now } from "../../lib/sync.js";
import { DEFAULT_SETTINGS } from "../../../../shared/constants/defaults/defaultSettings.js";

// The frontend still reads and writes one settings object. It is split on the way in:
//   preferences.language                  -> user_settings.language (per user)
//   preferences.appearance.currentTheme   -> user_settings.data (global preferred theme; currentTheme is resolved on read)
//   preferences.locationId                -> user_network_settings.location_id (per user per network)
//   everything else                       -> user_settings.data
// and put back together on the way out.
const MAX_BYTES = 64 * 1024;
const LANGUAGES = ["en", "ja", "de", "es", "fr", "it", "ko", "pt"];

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

const defaultTheme = DEFAULT_SETTINGS.preferences.appearance.currentTheme;

function canonicalTheme(row) {
    return row.built_in ? row.id.replace(/@\d+$/, "") : row.id;
}

async function preferredTheme(db, userId, data) {
    const saved = data.preferences?.appearance?.preferredTheme;
    if (typeof saved === "string" && saved) return saved;
    // Legacy preferences: use the most recently updated surviving network selection.
    const legacy = await db.prepare(`SELECT t.id, t.built_in FROM user_network_settings s
        JOIN themes t ON t.id = s.theme_id WHERE s.user_id = ?
        ORDER BY s.updated_at DESC, s.network_id ASC LIMIT 1`).bind(userId).first();
    return legacy ? canonicalTheme(legacy) : defaultTheme;
}

async function visibleTheme(db, user, access, id) {
    const where = await visibleThemeWhere(db, user, access);
    return db.prepare(`SELECT id, built_in FROM themes WHERE
        (id = ? OR (built_in = 1 AND id = ? || '@' || network_id)) AND ${where.sql}
        ORDER BY network_id = ? DESC LIMIT 1`)
        .bind(id, id, ...where.binds, access.networkId).first();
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
    if (!perNetwork?.location_id && preferences.locationId) {
        preferences.locationId = await builtInFor(c.env.DB, "locations", preferences.locationId, networkId);
    }
    const preferred = await preferredTheme(c.env.DB, user.id, data);
    const effective = await visibleTheme(c.env.DB, user, c.get("access"), preferred)
        ?? await visibleTheme(c.env.DB, user, c.get("access"), defaultTheme);
    preferences.appearance = { ...preferences.appearance, preferredTheme: preferred,
        currentTheme: effective?.id ?? defaultTheme };
    return c.json({ ...data, preferences });
});

settings.patch("/module-defaults", requireRole("user"), async (c) => {
    const { DB } = c.env;
    const user = c.get("user"), access = c.get("access");
    if (!user.id || access.session || access.display) return c.json({message:"Forbidden."},403);
    const text = await c.req.text();
    if (text.length > MAX_BYTES) return c.json({message:"Batch too large."},413);
    let edits;
    try { edits = JSON.parse(text)?.edits; }
    catch { return c.json({message:"Invalid JSON."},400); }
    const conflict = () => c.json({message:"Settings changed. Reload before saving."},409);
    for (let attempt = 0; attempt < 2; attempt++) {
        const row = await DB.prepare("SELECT data FROM user_settings WHERE user_id=?").bind(user.id).first();
        const data = row ? JSON.parse(row.data) : structuredClone(DEFAULT_SETTINGS);
        try {
            data.moduleDefaults = applyPersonalChanges(data.moduleDefaults ?? {},edits);
        } catch (error) {
            if (error instanceof DefaultsConflict) return conflict();
            if (error instanceof RangeError) return c.json({message:error.message},400);
            throw error;
        }
        const encoded = JSON.stringify(data);
        if (encoded.length > MAX_BYTES) return c.json({message:"Settings too large."},413);
        // Compare the entire row at write time. Retry unrelated concurrent saves against fresh data.
        const statement = row
            ? DB.prepare("UPDATE user_settings SET data=?,updated_at=? WHERE user_id=? AND data=?")
                .bind(encoded,now(),user.id,row.data)
            : DB.prepare("INSERT INTO user_settings(user_id,language,data,updated_at) VALUES (?,?,?,?) ON CONFLICT(user_id) DO NOTHING")
                .bind(user.id,DEFAULT_SETTINGS.preferences.language,encoded,now());
        const result = await statement.run();
        if (result.meta.changes === 1) return c.json({moduleDefaults:data.moduleDefaults});
    }
    return conflict();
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
    const existing = await c.env.DB.prepare("SELECT data FROM user_settings WHERE user_id = ?")
        .bind(user.id).first();
    const previous = await preferredTheme(c.env.DB, user.id, existing ? JSON.parse(existing.data) : {});
    const requested = preferences.appearance?.preferredTheme;
    let preferred = previous;
    if (requested !== undefined && requested !== previous) {
        if (typeof requested !== "string" || !requested) return c.json({ message: "Invalid theme." }, 400);
        const found = await visibleTheme(c.env.DB, user, c.get("access"), requested);
        if (!found) return c.json({ message: "Unknown theme." }, 400);
        preferred = canonicalTheme(found);
    }
    const locationId = preferences.locationId ? await builtInFor(c.env.DB, "locations", preferences.locationId, networkId) : null;

    if (language !== undefined && !LANGUAGES.includes(language)) {
        return c.json({ message: "Unsupported language." }, 400);
    }

    // The chosen theme and location must be ones this user can actually see in this network.
    for (const [table, id] of [["locations", locationId]]) {
        if (id === null) continue;
        const where = await visibleWhere(c.env.DB, user, c.get("access"));
        const found = await c.env.DB.prepare(`SELECT 1 FROM ${table} WHERE id = ? AND ${where.sql}`)
            .bind(id, ...where.binds)
            .first();
        if (!found) return c.json({ message: `Unknown ${table.slice(0, -1)}.` }, 400);
    }

    delete preferences.language;
    delete preferences.locationId;
    preferences.appearance = { ...preferences.appearance, preferredTheme: preferred };
    delete preferences.appearance.currentTheme;
    const data = JSON.stringify({ ...body, preferences });
    const stamp = now();

    const statements = [
        c.env.DB.prepare(
            `INSERT INTO user_settings (user_id, language, data, updated_at) VALUES (?1, COALESCE(?2, 'en'), ?3, ?4)
             ON CONFLICT(user_id) DO UPDATE SET
                 language = COALESCE(?2, language),
                 data = CASE WHEN ?5 = 1 THEN
                    json_set(?3, '$.moduleDefaults', json(COALESCE(json_extract(user_settings.data,'$.moduleDefaults'),'{}')))
                    ELSE ?3 END, updated_at = ?4`,
        ).bind(user.id, language ?? null, data, stamp, c.req.query("preserveDefaults") === "1" ? 1 : 0),
    ];
    if (locationId) {
        statements.push(
            c.env.DB.prepare(
                `INSERT INTO user_network_settings (user_id, network_id, location_id, updated_at)
                 VALUES (?1, ?2, ?3, ?4)
                 ON CONFLICT(user_id, network_id) DO UPDATE SET
                     location_id = COALESCE(?3, location_id), updated_at = ?4`,
            ).bind(user.id, networkId, locationId, stamp),
        );
    }
    await c.env.DB.batch(statements);
    return c.json({ success: true });
});

export default settings;

