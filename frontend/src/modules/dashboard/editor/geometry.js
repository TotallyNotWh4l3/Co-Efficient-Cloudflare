export const CANVAS = { width: 1920, height: 1080 };
export const GRID_SIZES = Array.from({ length: 12 }, (_, i) => (i + 1) * 8);
export function fitScale(width, height, canvas = CANVAS) {
    return Math.min(width / canvas.width, height / canvas.height);
}
