import { CANVAS } from './geometry.js';

export function previewModules(dashboard) {
    const layout = dashboard.layout ?? {};
    const columns = Math.max(1, layout.columns ?? 3);
    const cell = (layout.gridSize ?? 1) * 8;
    const gap = layout.gap ?? 16;
    const padding = layout.padding ?? 16;
    return (dashboard.modules ?? []).map(module => {
        const index = module.cellIndex ?? 0;
        return {
            ...structuredClone(module),
            rect: {
                x: padding + (index % columns) * (cell + gap),
                y: padding + Math.floor(index / columns) * (cell + gap),
                width: (module.layout?.w ?? 1) * (cell + gap) - gap,
                height: (module.layout?.h ?? 1) * (cell + gap) - gap,
            },
        };
    });
}

export function findFreeRect(modules, width, height, grid, canvas = CANVAS) {
    for (let y = 0; y + height <= canvas.height; y += grid) {
        for (let x = 0; x + width <= canvas.width; x += grid) {
            if (modules.every(({ rect: r }) => x + width <= r.x || r.x + r.width <= x || y + height <= r.y || r.y + r.height <= y)) {
                return { x, y, width, height };
            }
        }
    }
    return null;
}
