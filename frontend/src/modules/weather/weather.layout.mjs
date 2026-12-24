export function weatherLayout({ width = 0, height = 0 } = {}, settings = {}, days = 7) {
    const design = ["instrument", "briefing"].includes(settings.design) ? settings.design : "atmosphere";
    const requested = settings.mode ?? settings.view;
    const mode = ["current", "forecast"].includes(requested) ? requested : "combined";
    const pad = Math.max(0, Math.min(14, Math.floor(Math.min(width, height) / 28)));
    const w = Math.max(0, width - 2 * pad);
    const h = Math.max(0, height - 2 * pad - (mode === "forecast" ? 22 : 0));
    const roomy = w >= 400 && h >= 420;
    const gap = w < 300 || h < 220 ? 4 : roomy ? 12 : 8;
    const dayWidth = design === "instrument" ? 58 : 51;
    const perRow = Math.max(1, Math.floor(w / dayWidth));
    const pickerHeight = 28 + gap;
    const wide = w >= 440 && (h < 310 + (mode === "combined" && days ? pickerHeight : 0) || w > 2.15 * h);
    const currentHeight = wide ? 74 : roomy ? 134 : 128;
    const daysHeight = roomy ? 78 : 66;
    const chartHeight = 92 + pickerHeight + 24 + 6;
    const hasChart = mode !== "current" && days > 0 && w >= 210 && h >= 132;
    const pages = [];
    const allDays = days <= perRow;
    const showCurrent = mode !== "forecast" || !days;
    const fullHeight = (showCurrent ? currentHeight + gap : 0) + daysHeight + gap + chartHeight;
    if (mode === "forecast" && !days) pages.push({ id: "empty" });
    else if (mode === "current" || !days) {
        if (h >= currentHeight || w >= 400 && h >= 74) pages.push({ id: "current", current: true, metrics: true });
        else {
            pages.push({ id: "current", current: true });
            if (h >= 72 && w >= 138) pages.push({ id: "metrics", metrics: true });
        }
    } else if (allDays && hasChart && h >= fullHeight) {
        pages.push({ id: "full", current: showCurrent, metrics: showCurrent, start: 0, count: days, chart: true });
    } else {
        const free = h - 28 - (mode === "forecast" ? 0 : 22);
        if (showCurrent) {
            const metrics = free >= currentHeight || w >= 400 && free >= 74;
            pages.push({ id: "current", current: true, metrics });
            if (!metrics && free >= 44 && w >= 138) pages.push({ id: "metrics", metrics: true });
        }
        const together = hasChart && free >= daysHeight + gap + chartHeight;
        for (let start = 0; start < days; start += perRow) {
            pages.push({ id: "days-" + start, start, count: Math.min(days - start, perRow), chart: together });
        }
        if (hasChart && !together) pages.push({ id: "chart", chart: true });
    }
    return { mode, design, pages, pad, gap, wide, tiny: w < 220 || h < 115,
        currentHeight, daysHeight, hasChart, perRow };
}

export function resolveLocation(reference, preferred, options) {
    const find = id => options.find(o => String(o.id) === String(id));
    if (reference != null && reference !== "") return find(reference)?.id ?? null;
    return find(preferred)?.id ?? options[0]?.id ?? null;
}

export function weatherKind(code, day = true) {
    if (code === 0) return day ? "clear" : "night";
    if (code === 1 || code === 2) return day ? "partial" : "nightCloud";
    if (code === 45 || code === 48) return "fog";
    if (code >= 95) return "storm";
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
    if (code >= 51 && code <= 82) return "rain";
    return "cloud";
}

