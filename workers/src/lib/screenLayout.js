import { normalizeLayout, validData } from "../modules/layouts/geometry.js";

// A fixed layout for a guest or display session (stored in its config as `layout`).
// Same shape as a user's layout: { name?, columns, rows, gap?, padding?, modules[] }.
const MAX_BYTES = 64 * 1024;
const MAX_COLUMNS = 12;
const MAX_ROWS = 50;
const MAX_MODULES = 40;

const int = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const plain = (v) => v && typeof v === "object" && !Array.isArray(v);

/** Returns { layout } (cleaned) or { error }. */
export function cleanLayout(input) {
    if (!plain(input) || JSON.stringify(input).length > MAX_BYTES) return { error: "Invalid layout." };
    if (input.schemaVersion === 2) {
        if (!validData(input)) return { error: "Invalid logical layout." };
        return { layout: { schemaVersion:2, name: typeof input.name === "string" ? input.name.slice(0,100) : "Display", canvas:input.canvas, gap:input.gap ?? 16, padding:input.padding ?? 16, modules:input.modules.map(m=>({id:m.id,type:m.type,settings:m.settings,rect:m.rect})) } };
    }
    const { columns, rows, gap, padding, modules } = input;
    if (!int(columns, 1, MAX_COLUMNS) || !int(rows, 1, MAX_ROWS)) return { error: "Invalid layout size." };
    if (!Array.isArray(modules) || modules.length > MAX_MODULES) return { error: "Invalid layout modules." };

    const clean = [];
    for (const m of modules) {
        const w = m?.layout?.w;
        const h = m?.layout?.h;
        const ok =
            plain(m) &&
            typeof m.id === "string" && m.id.length > 0 && m.id.length <= 64 &&
            typeof m.type === "string" && m.type.length > 0 && m.type.length <= 40 &&
            int(m.cellIndex, 0, MAX_COLUMNS * MAX_ROWS) &&
            int(w, 1, columns) && int(h, 1, MAX_ROWS) &&
            (m.settings === undefined || (plain(m.settings) && JSON.stringify(m.settings).length <= 8 * 1024));
        if (!ok) return { error: "Invalid layout module." };
        clean.push({
            id: m.id,
            type: m.type,
            settings: m.settings ?? {},
            layout: { w, h, ...(int(m.layout.hc, 0, MAX_COLUMNS) && int(m.layout.hr, 0, MAX_ROWS) ? { hc: m.layout.hc, hr: m.layout.hr } : {}) },
            cellIndex: m.cellIndex,
        });
    }
    const spacing = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(200, v)) : undefined);
    return {
        layout: {
            name: typeof input.name === "string" ? input.name.slice(0, 100) : "Display",
            columns,
            rows,
            ...(spacing(gap) !== undefined ? { gap: spacing(gap) } : {}),
            ...(spacing(padding) !== undefined ? { padding: spacing(padding) } : {}),
            modules: clean,
        },
    };
}

/**
 * The request's `layout` field: "mine" copies the caller's saved desktop layout in this network,
 * an object is checked and used, undefined means none. Returns { layout } or { error }.
 */
export async function readLayout(db, user, networkId, input) {
    if (input === undefined || input === null) return { layout: undefined };
    if (input === "mine") {
        const row = await db.prepare(`SELECT r.* FROM layout_resources r
            WHERE r.device='desktop' AND (r.id=(SELECT layout_id FROM user_layout_preferences WHERE user_id=?1 AND device='desktop') OR r.id='default-desktop')
            AND (r.scope='preset' OR (r.scope='private' AND r.owner_id=?1) OR (r.scope='network' AND r.network_id=?2))
            ORDER BY CASE WHEN r.id='default-desktop' THEN 1 ELSE 0 END LIMIT 1`).bind(user.id,networkId).first();
        if (!row) return { error: "No available layout to copy." };
        const data=normalizeLayout(JSON.parse(row.data),row.device);
        const presentation=await db.prepare('SELECT gap,padding FROM user_layout_presentation WHERE user_id=? AND layout_id=?').bind(user.id,row.id).first();
        const overrides=(await db.prepare('SELECT module_id,setting_key,value FROM user_layout_module_settings WHERE user_id=? AND network_id=? AND layout_id=?').bind(user.id,networkId,row.id).all()).results;
        const modules=data.modules.map(m=>({...m,settings:{...m.settings,...Object.fromEntries(overrides.filter(o=>o.module_id===m.id).map(o=>[o.setting_key,JSON.parse(o.value)]))}}));
        return cleanLayout({ ...data, ...(presentation??{}), name:row.name, modules });
    }
    return cleanLayout(input);
}
