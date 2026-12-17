// Preserve legacy module settings and expand the canvas rather than clip modules.
export function normalizeLayout(data, device) {
    if (data.schemaVersion === 2) return data;
    const layout = data.layout ?? data;
    const columns = Math.max(1, layout.columns ?? 3);
    const cell = (layout.gridSize ?? 1) * 8;
    const gap = layout.gap ?? 16;
    const padding = layout.padding ?? 16;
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
    return { schemaVersion: 2, gap, padding, modules, canvas: {
        width: Math.max(device === 'phone' ? 1080 : 1920, ...modules.map(m => m.rect.x + m.rect.width + padding)),
        height: Math.max(device === 'phone' ? 1920 : 1080, ...modules.map(m => m.rect.y + m.rect.height + padding)),
    } };
}
