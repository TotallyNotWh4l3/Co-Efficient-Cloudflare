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
        const row = await db
            .prepare(
                `SELECT name, data FROM layouts
                 WHERE user_id = ? AND network_id = ? AND device = 'desktop' AND is_active = 1`,
            )
            .bind(user.id, networkId)
            .first();
        if (!row) return { error: "You have no saved layout in this network to copy." };
        return cleanLayout({ name: row.name, ...JSON.parse(row.data) });
    }
    return cleanLayout(input);
}
