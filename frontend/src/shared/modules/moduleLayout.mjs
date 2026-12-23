// All dimensions are local CSS pixels before any canvas transform.
const length = value => Number.isFinite(value) ? Math.max(0, value) : 0;

export function contentSize(size, { inset = 0, header = 0, footer = 0 } = {}) {
    return {
        width: length(size.width - length(inset) * 2),
        height: length(size.height - length(inset) * 2 - length(header) - length(footer)),
    };
}

export function resolveModuleLayout(type, size, settings = {}, chrome) {
    const { width, height } = contentSize(size, chrome);
    const ratio = height ? width / height : 0;
    const shape = ratio < .4 ? "ultra-tall" : ratio < .75 ? "tall" : ratio < 1.5 ? "balanced"
        : ratio < 2.5 ? "wide" : "ultra-wide";
    const density = width < 144 || height < 80 ? "tiny" : width < 280 || height < 160 ? "compact"
        : width >= 560 && height >= 320 ? "expanded" : "standard";
    const mode = settings.mode ?? settings.layout ?? settings.view;
    const lines = type === "transit" && mode === "line";
    const week = type === "schedule" && mode === "week";
    const orientation = lines ? (settings.orientation === "vertical" ? "vertical" : "horizontal")
        : week ? (settings.weekOrientation === "horizontal" ? "horizontal" : "vertical")
        : ratio >= 1.5 ? "horizontal" : "vertical";
    const rows = Math.max(0, Math.floor(height / (density === "expanded" ? 44 : 32)));
    const columns = Math.max(0, Math.floor(width / 160));
    return {
        width, height, shape, density, orientation, rows, columns,
        showDate: settings.showDate !== false && height >= 76 && width >= 120,
        showSeconds: settings.showSeconds !== false && width >= 180 && height >= 60,
    };
}
