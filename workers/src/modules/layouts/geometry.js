import { supportsLayout } from "../../../../shared/modules/moduleMigration.mjs";

// Preserve legacy module settings and expand the canvas rather than clip modules.
export function normalizeLayout(data, device) {
    // Never interpret unknown geometry as a legacy cell grid. Keep the version
    // marker on the read-only projection so older clients cannot save it as v2.
    if (!supportsLayout(data)) {
        if (data?.schemaVersion === 2 && Array.isArray(data.modules) && data.canvas) return data;
        return { schemaVersion: data?.schemaVersion, moduleConfigVersion: data?.moduleConfigVersion,
            canvas: { width: device === "phone" ? 1080 : 1920, height: device === "phone" ? 1920 : 1080 },
            modules: [], gap: 0, padding: 0 };
    }
    if (data.schemaVersion === 2) return data;
    const layout = data.layout ?? data;
    const columns = Math.max(1, layout.columns ?? 3);
    const cell = (layout.gridSize ?? 1) * 8;
    const gap = Math.round(layout.gap ?? 16);
    const padding = Math.round(layout.padding ?? 16);
    const stride = cell + gap;
    const modules = (data.modules ?? []).map(m => {
        const index = m.cellIndex ?? 0;
        return { id: m.id, type: m.type, settings: m.settings ?? {}, rect: {
            x: padding + index % columns * stride,
            y: padding + Math.floor(index / columns) * stride,
            width: (m.layout?.w ?? 1) * stride - gap,
            height: (m.layout?.h ?? 1) * stride - gap,
        } };
    });
    return { schemaVersion: 2, gap: 0, padding: 0, modules, canvas: {
        width: Math.max(device === 'phone' ? 1080 : 1920, ...modules.map(m => m.rect.x + m.rect.width + padding)),
        height: Math.max(device === 'phone' ? 1920 : 1080, ...modules.map(m => m.rect.y + m.rect.height + padding)),
    } };
}

export const validData = d => {
    if (!supportsLayout(d) || d.schemaVersion !== 2 || !Array.isArray(d.modules) || d.modules.length > 40 || JSON.stringify(d).length > 90000) return false;
    if (![d.gap ?? 16, d.padding ?? 16].every(v => Number.isInteger(v) && v >= 0 && v <= 200)) return false;
    if (d.gridSize !== undefined && (!Number.isInteger(d.gridSize) || d.gridSize < 8 || d.gridSize > 96 || d.gridSize % 8 !== 0)) return false;
    const {width,height} = d.canvas ?? {};
    if (![width,height].every(v=>Number.isInteger(v)&&v>=8&&v<=16384)) return false;
    const ids = new Set(); const rects=[];
    for (const m of d.modules) {
        if (!m || typeof m.id !== 'string' || !m.id || m.id.length > 64 || ids.has(m.id) || typeof m.type !== 'string' || !m.type || m.type.length > 40 || !m.settings || typeof m.settings !== 'object' || Array.isArray(m.settings) || JSON.stringify(m.settings).length > 8192) return false;
        const r=m.rect; if (!r || ![r.x,r.y,r.width,r.height].every(Number.isInteger) || r.x<0 || r.y<0 || r.width<8 || r.height<8 || r.x+r.width>width || r.y+r.height>height) return false;
        if (rects.some(s=>r.x<s.x+s.width && s.x<r.x+r.width && r.y<s.y+s.height && s.y<r.y+r.height)) return false;
        ids.add(m.id); rects.push(r);
    }
    return true;
};

