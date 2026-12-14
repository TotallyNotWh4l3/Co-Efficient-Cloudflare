import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/requireRole.js";
import { now, isUniqueError } from "../../lib/sync.js";
import { loadNetworkDefaults } from "../../lib/networkDefaults.js";
import { footprint, canPlaceAt, reflowModules } from "../../../../shared/utils/grid.js";
import { DEFAULT_DASHBOARD } from "../../../../shared/constants/defaults/defaultDashboard.js";

// One layout per user, per network, per device (desktop or phone), stored in the `layouts` table.
// data = { columns, rows, gap, padding, modules[] } (today's shape); name is its own column.
// Saves are optimistic: a write only lands if `version` has not moved, otherwise it is retried.
const MAX_COLUMNS = 12;
const MAX_ROWS = 50;
const MAX_MODULES = 40;
const MAX_SETTINGS_BYTES = 8 * 1024;
const DEVICES = ["desktop", "phone"];

const dashboard = new Hono();
dashboard.use(authenticate);

const clamp = (value, max, fallback = 1) => {
    const n = Math.trunc(Number(value));
    return Number.isFinite(n) ? Math.max(1, Math.min(max, n)) : fallback;
};
const spacing = (value) => {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(0, Math.min(200, n)) : undefined;
};
const homeLayout = (w, h, cellIndex, columns) => ({
    w,
    h,
    hc: cellIndex % columns,
    hr: Math.floor(cellIndex / columns),
});

/** First empty cell (row-major) that a w x h module fits in; grows the grid by rows only if needed. */
function findFirstFreeCell(modules, columns, rows, w, h) {
    const occupied = new Set();
    for (const m of modules) {
        for (const cell of footprint(m.cellIndex, m.layout?.w ?? 1, m.layout?.h ?? 1, columns)) {
            occupied.add(cell);
        }
    }
    let gridRows = rows;
    for (;;) {
        for (let index = 0; index < columns * gridRows; index += 1) {
            if ((index % columns) + w > columns) continue;
            if (Math.floor(index / columns) + h > gridRows) continue;
            if (footprint(index, w, h, columns).every((cell) => !occupied.has(cell))) {
                return { cellIndex: index, rows: gridRows };
            }
        }
        gridRows += 1;
    }
}

function defaultItem() {
    const { columns, rows, gap, padding } = DEFAULT_DASHBOARD.layout;
    return {
        name: DEFAULT_DASHBOARD.name,
        columns,
        rows,
        gap,
        padding,
        modules: (DEFAULT_DASHBOARD.modules ?? []).map((m) => ({
            id: crypto.randomUUID(),
            type: m.type,
            // The shipped weather location id belongs to the old deployment; use the built-in one.
            settings:
                m.type === "weather" && m.settings?.location
                    ? { ...m.settings, location: "default-location" }
                    : (m.settings ?? {}),
            layout: m.layout ?? { w: 1, h: 1 },
            cellIndex: m.cellIndex ?? 0,
        })),
    };
}

/** The layout someone without a saved one starts with: the Administrator's default for the network (desktop only), else the shipped one. */
async function startingItem(db, networkId, device) {
    const row = device === "desktop" ? await loadNetworkDefaults(db, networkId) : null;
    if (!row?.layout) return defaultItem();
    const layout = JSON.parse(row.layout);
    return {
        name: layout.name ?? DEFAULT_DASHBOARD.name,
        columns: layout.columns,
        rows: layout.rows,
        gap: layout.gap ?? DEFAULT_DASHBOARD.layout.gap,
        padding: layout.padding ?? DEFAULT_DASHBOARD.layout.padding,
        // Every user gets their own copy of the modules, so each needs a fresh id.
        modules: layout.modules.map((m) => ({ ...m, id: crypto.randomUUID() })),
    };
}

const toState = (item, device) => ({
    id: "main",
    name: item.name ?? "Main Dashboard",
    device,
    layout: { columns: item.columns, rows: item.rows, gap: item.gap, padding: item.padding },
    modules: [...item.modules].sort((a, b) => a.cellIndex - b.cellIndex),
});

async function load(db, key) {
    const row = await db
        .prepare(
            `SELECT id, name, data, version FROM layouts
             WHERE user_id = ? AND network_id = ? AND device = ? AND is_active = 1`,
        )
        .bind(key.userId, key.networkId, key.device)
        .first();
    return row ? { id: row.id, version: row.version, item: { name: row.name, ...JSON.parse(row.data) } } : null;
}

async function save(db, key, item, stored) {
    const { name, ...data } = item;
    if (stored) {
        const result = await db
            .prepare(
                `UPDATE layouts SET name = ?, data = ?, version = version + 1, updated_at = ?
                 WHERE id = ? AND version = ?`,
            )
            .bind(name, JSON.stringify(data), now(), stored.id, stored.version)
            .run();
        if (result.meta.changes !== 1) throw Object.assign(new Error("version moved"), { conflict: true });
        return;
    }
    await db
        .prepare(
            `INSERT INTO layouts (user_id, network_id, device, name, is_active, data, version, updated_at)
             VALUES (?, ?, ?, ?, 1, ?, 1, ?)`,
        )
        .bind(key.userId, key.networkId, key.device, name, JSON.stringify(data), now())
        .run();
}

/**
 * Loads (or creates in memory) the layout, applies `change`, and saves it only if something changed.
 * A read-only role (guest) gets the result without anything being written.
 */
async function mutate(c, change) {
    const key = {
        userId: c.get("user").id,
        networkId: c.get("access").networkId,
        device: DEVICES.includes(c.req.query("device")) ? c.req.query("device") : "desktop",
    };
    const persist = c.get("access").role !== "guest";

    for (let attempt = 0; ; attempt += 1) {
        const stored = await load(c.env.DB, key);
        const item = stored ? stored.item : await startingItem(c.env.DB, key.networkId, key.device);
        const before = JSON.stringify(item);
        const result = change(item);
        if ((stored && JSON.stringify(item) === before) || !persist) return { result, item, key };
        try {
            await save(c.env.DB, key, item, stored);
            return { result, item, key };
        } catch (error) {
            if ((!error.conflict && !isUniqueError(error)) || attempt >= 4) throw error;
        }
    }
}

/** Re-places modules for a grid size without losing where the user put them. Returns changed ids. */
function applyReflow(item, columns, rows) {
    const changed = [];
    const result = reflowModules(item.modules, item.columns, columns, rows);
    for (const next of result.modules) {
        const module = item.modules.find((m) => m.id === next.id);
        const same =
            module.cellIndex === next.cellIndex &&
            ["w", "h", "hc", "hr"].every((k) => module.layout[k] === next.layout[k]);
        if (same) continue;
        module.cellIndex = next.cellIndex;
        module.layout = next.layout;
        changed.push(next.id);
    }
    item.columns = columns;
    item.rows = result.rows;
    return changed;
}

const validSettings = (value) =>
    value === undefined ||
    (value && typeof value === "object" && !Array.isArray(value) && JSON.stringify(value).length <= MAX_SETTINGS_BYTES);

// Reading also heals the layout (modules that no longer fit are moved), like the old server did.
dashboard.get("/", async (c) => {
    // A guest or display session may have a fixed layout chosen by whoever created it.
    const access = c.get("access");
    const fixed = access.display?.layout ?? access.session?.layout;
    if (fixed) return c.json(toState(fixed, DEVICES.includes(c.req.query("device")) ? c.req.query("device") : "desktop"));

    const { item, key } = await mutate(c, (it) => void applyReflow(it, it.columns, it.rows));
    return c.json(toState(item, key.device));
});

dashboard.patch("/layout", requireRole("user"), async (c) => {
    const body = (await c.req.json().catch(() => null)) ?? {};
    const { item, key } = await mutate(c, (it) => {
        if (typeof body.name === "string") it.name = body.name.slice(0, 100);
        if (spacing(body.gap) !== undefined) it.gap = spacing(body.gap);
        if (spacing(body.padding) !== undefined) it.padding = spacing(body.padding);
        if (body.columns !== undefined || body.rows !== undefined) {
            applyReflow(it, clamp(body.columns ?? it.columns, MAX_COLUMNS), clamp(body.rows ?? it.rows, MAX_ROWS));
        }
    });
    return c.json(toState(item, key.device));
});

dashboard.post("/modules", requireRole("user"), async (c) => {
    const { type, settings, layout } = (await c.req.json().catch(() => null)) ?? {};
    if (typeof type !== "string" || !type || type.length > 40) {
        return c.json({ message: "Module type is required." }, 400);
    }
    if (!validSettings(settings)) return c.json({ message: "Invalid module settings." }, 400);

    let tooMany = false;
    const { result } = await mutate(c, (it) => {
        if (it.modules.length >= MAX_MODULES) {
            tooMany = true;
            return null;
        }
        const w = clamp(layout?.w ?? 1, it.columns);
        const h = clamp(layout?.h ?? 1, MAX_ROWS);
        const spot = findFirstFreeCell(it.modules, it.columns, it.rows, w, h);
        const module = {
            id: crypto.randomUUID(),
            type,
            settings: settings ?? {},
            layout: homeLayout(w, h, spot.cellIndex, it.columns),
            cellIndex: spot.cellIndex,
        };
        it.rows = spot.rows;
        it.modules.push(module);
        return module;
    });
    if (tooMany) return c.json({ message: `Module limit reached (${MAX_MODULES}).` }, 409);
    return c.json(result, 201);
});

// Resizes in place if it still fits, otherwise re-places it like adding a module does.
dashboard.patch("/modules/:id/layout", requireRole("user"), async (c) => {
    const { w, h } = (await c.req.json().catch(() => null)) ?? {};
    if (!w || !h) return c.json({ message: "A width and height are required." }, 400);

    const { result } = await mutate(c, (it) => {
        const target = it.modules.find((m) => m.id === c.req.param("id"));
        if (!target) return null;
        const nw = clamp(w, it.columns);
        const nh = clamp(h, MAX_ROWS);
        const others = it.modules.filter((m) => m.id !== target.id);
        const fits = canPlaceAt({
            col: target.cellIndex % it.columns,
            row: Math.floor(target.cellIndex / it.columns),
            w: nw,
            h: nh,
            columns: it.columns,
            rows: it.rows,
            others,
        }).ok;
        if (!fits) {
            const spot = findFirstFreeCell(others, it.columns, it.rows, nw, nh);
            target.cellIndex = spot.cellIndex;
            it.rows = spot.rows;
        }
        target.layout = homeLayout(nw, nh, target.cellIndex, it.columns);
        return target;
    });
    return result ? c.json(result) : c.json({ message: "Module not found." }, 404);
});

dashboard.patch("/modules/:id/position", requireRole("user"), async (c) => {
    const cellIndex = Number((await c.req.json().catch(() => null))?.cellIndex);
    if (!Number.isInteger(cellIndex) || cellIndex < 0) {
        return c.json({ message: "A valid cell index is required." }, 400);
    }

    const { result } = await mutate(c, (it) => {
        const target = it.modules.find((m) => m.id === c.req.param("id"));
        if (!target) return null;
        const { w = 1, h = 1 } = target.layout;
        const check = canPlaceAt({
            col: cellIndex % it.columns,
            row: Math.floor(cellIndex / it.columns),
            w,
            h,
            columns: it.columns,
            rows: it.rows,
            others: it.modules.filter((m) => m.id !== target.id),
        });
        if (!check.ok) return { error: check.reason };
        target.cellIndex = cellIndex;
        target.layout = homeLayout(w, h, cellIndex, it.columns);
        return { module: target };
    });

    if (!result) return c.json({ message: "Module not found." }, 404);
    if (result.error) {
        return c.json(
            {
                message:
                    result.error === "occupied"
                        ? "That position is already taken by another module."
                        : "The module doesn't fit at that position.",
                reason: result.error,
            },
            409,
        );
    }
    return c.json(result.module);
});

dashboard.patch("/modules/:id/settings", requireRole("user"), async (c) => {
    const { key, value } = (await c.req.json().catch(() => null)) ?? {};
    if (typeof key !== "string" || !key || key.length > 64) {
        return c.json({ message: "A settings key is required." }, 400);
    }
    if (JSON.stringify(value ?? null).length > MAX_SETTINGS_BYTES) {
        return c.json({ message: "Setting value is too large." }, 413);
    }

    const { result } = await mutate(c, (it) => {
        const target = it.modules.find((m) => m.id === c.req.param("id"));
        if (!target) return null;
        target.settings = { ...target.settings, [key]: value };
        return target;
    });
    return result ? c.json(result) : c.json({ message: "Module not found." }, 404);
});

dashboard.delete("/modules/:id", requireRole("user"), async (c) => {
    const { result } = await mutate(c, (it) => {
        const count = it.modules.length;
        it.modules = it.modules.filter((m) => m.id !== c.req.param("id"));
        return it.modules.length < count;
    });
    return result ? c.json({ success: true }) : c.json({ message: "Module not found." }, 404);
});

export default dashboard;
