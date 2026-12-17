import { CANVAS } from './geometry.js';

export function previewModules(dashboard) {
    if (dashboard.canvas) return structuredClone(dashboard.modules ?? []);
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

export function validRect(rect, modules, id, canvas = CANVAS) {
    const { x, y, width, height } = rect;
    return [x,y,width,height].every(Number.isFinite) && x >= 0 && y >= 0 && width >= 8 && height >= 8 && x + width <= canvas.width && y + height <= canvas.height && modules.every(({id: other, rect:r}) => other === id || x+width <= r.x || r.x+r.width <= x || y+height <= r.y || r.y+r.height <= y);
}

export function gestureRect(r, direction, dx, dy, grid, snap) {
    const q = n => snap ? Math.round(n/grid)*grid : Math.round(n);
    if (direction === 'move') return {...r, x: dx === 0 ? r.x : q(r.x+dx), y: dy === 0 ? r.y : q(r.y+dy)};
    let {x,y,width,height} = r;
    if (direction.includes('w') && dx) { x = q(r.x+dx); width = r.x+r.width-x; }
    if (direction.includes('e') && dx) width = q(r.x+r.width+dx)-r.x;
    if (direction.includes('n') && dy) { y = q(r.y+dy); height = r.y+r.height-y; }
    if (direction.includes('s') && dy) height = q(r.y+r.height+dy)-r.y;
    return {x,y,width,height};
}
