import { moduleDefinitions, getModuleDefinition } from "../../shared/modules/moduleRegistry";

// Compatibility API for the cell-based editor. Pixel rectangles remain independent.
export const MODULE_MIN_SIZES = Object.freeze(Object.fromEntries(
    moduleDefinitions.filter(({ minimums }) => Object.keys(minimums).length)
        .map(({ type, minimums }) => [type, minimums]),
));

const FALLBACK_MIN = Object.freeze({ w: 1, h: 1 });

export function getMinSize(type, view) {
    const modes = getModuleDefinition(type)?.minimums;
    return modes && Object.hasOwn(modes, view) ? modes[view] : FALLBACK_MIN;
}

/**
 * Returns the { w, h } a module should grow to so it meets `min`, or null
 * when it already does (the common case — no request is sent at all).
 * Only ever grows a dimension, never shrinks one, and never asks for more
 * than the grid itself can hold.
 */
export function growToMinSize(current, min, columns, rows) {
    const w = current?.w ?? 1;
    const h = current?.h ?? 1;
    const nextW = Math.max(w, Math.min(min.w, columns));
    const nextH = Math.max(h, Math.min(min.h, rows));
    if (nextW === w && nextH === h) return null;
    return { w: nextW, h: nextH };
}
