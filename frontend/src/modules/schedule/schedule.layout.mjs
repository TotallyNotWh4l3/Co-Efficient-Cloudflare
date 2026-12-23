// Civil dates stay local to the dashboard clock, including through DST transitions.
const bounded = (value, low, high, fallback) =>
    Number.isInteger(value) ? Math.min(high, Math.max(low, value)) : fallback;

export function scheduleOptions(settings = {}, type = "schedule") {
    const raw = settings.layout ?? settings.mode;
    const mode = type === "todaySchedule" ? "upcoming" : ["week","upcoming"].includes(raw) ? raw : "month";
    return {
        mode,
        design: ["cards","activity"].includes(settings.design) ? settings.design : "grid",
        relative: mode !== "upcoming" && settings.viewMode === "relative",
        rows: mode === "week" && settings.weekOrientation === "horizontal",
        before: bounded(settings.daysBefore, 0, mode === "week" ? 6 : 29, 0),
        horizon: bounded(settings.horizonDays, 1, 30, 2),
    };
}

export function shift(date, days) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
}

export function navigate(date, mode, step) {
    return mode === "week" ? shift(date, 7 * step)
        : new Date(date.getFullYear(), date.getMonth() + step, 1, 12);
}

export function period(plan, today, anchor = today) {
    const week = plan.mode === "week";
    const upcoming = plan.mode === "upcoming";
    const count = upcoming ? plan.horizon : week ? 7 : plan.relative ? 30 : 42;
    const first = week ? anchor : navigate(anchor, "month", 0);
    const start = upcoming ? today : plan.relative ? shift(today, -plan.before) : shift(first, -first.getDay());
    return Array.from({ length: count }, (_, i) => shift(start, i));
}

export function frame(width, height) {
    const tiny = width < 300 || height < 170;
    return { tiny, pad: tiny ? 4 : Math.min(14, Math.max(7, Math.floor(Math.min(width,height) * .025))),
        gap: tiny ? 3 : 6, toolbar: tiny ? 20 : 30 };
}

// Input is the pager's content box before the controls are reserved.
export function calendarFit(plan, tiny, height, total) {
    const dow = plan.rows ? 0 : tiny ? 15 : 24;
    const gap = plan.rows ? 4 : plan.design === "cards" ? (tiny ? 2 : 4) : 1;
    const minimum = plan.rows ? (tiny ? 25 : 39) : tiny ? 20 : 34;
    const fit = space => Math.max(1, Math.floor((space - dow + (dow ? 0 : gap) - 2) / (minimum + gap)));
    const reserved = fit(height) < total ? 28 : 0;
    const capacity = Math.max(1, Math.min(total, fit(height - reserved)));
    return { capacity, pages: Math.ceil(total / capacity), reserved, gap, dow, compact: false };
}

export function groupRows(days, rows) {
    const size = rows ? 1 : 7;
    return Array.from({ length: Math.ceil(days.length / size) }, (_, i) => days.slice(i * size, i * size + size));
}

export function isPast(event, key, today, time) {
    const end = event.endDate || event.eventDate;
    return key === today && end === today && (event.endTime || event.eventTime || "23:59").slice(0,5) < time;
}

// Pack complete event rows. Repeat day headings on overflow, keeping each event accessible.
export function upcomingPlan(groups, design, width, height) {
    const focus = design === "activity";
    const side = design === "grid" && width >= 420 && height >= 110 && groups.length > 1;
    const row = height < 145 ? 28 : 42;
    const head = 22, gap = 4;
    function pack(space) {
        const pages = [];
        let page = [], used = 0;
        for (const group of groups) {
            const items = group.items.length ? group.items : [null];
            for (let i = 0; i < items.length;) {
                const start = i;
                if (page.length && (focus || (side ? page.length === 2 : used + gap + head + gap + row > space))) {
                    page = [];
                    used = 0;
                }
                if (!page.length) pages.push(page);
                const budget = space - (side ? 0 : used + (page.length ? gap : 0));
                const n = focus ? 1 : Math.max(1, Math.floor((budget - head) / (row + gap)));
                const slice = items.slice(i, i + n);
                page.push({ key: group.key, start, items: slice, total: group.items.length });
                i += slice.length;
                used += (page.length > 1 ? gap : 0) + head + slice.length * (row + gap);
            }
        }
        return pages;
    }
    const full = pack(height);
    const pages = full.length > 1 ? pack(height - 28) : full;
    return { pages, side, row, head, gap, focus };
}
