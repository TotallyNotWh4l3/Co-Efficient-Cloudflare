// Layout is measured inside the station header, before the optional pager.
export function transitOptions(value = {}) {
    const count = Number(value.count ?? value.departureCount);
    return {
        design: ["tickets", "next"].includes(value.design) ? value.design : "timetable",
        line: (value.view ?? value.mode) === "line",
        vertical: value.orientation === "vertical",
        themed: (value.colorMode ?? value.lineColor) === "theme",
        seconds: (value.timer ?? value.countdown) !== "minutes",
        count: Number.isInteger(count) ? Math.max(1, Math.min(12, count)) : 5,
    };
}

export function transitFit(options, width, height, total) {
    const w = Math.max(0, width), h = Math.max(0, height);
    const { line, vertical, design } = options;
    const columns = line ? (vertical ? Math.max(1, Math.floor(w / 120)) : 1)
        : design === "timetable" ? 1 : Math.max(1, Math.floor((w + 6) / (design === "tickets" ? 148 : 142)));
    const row = line ? (vertical ? 150 : 82) : design === "tickets" ? 100 : design === "next" ? 66 : 36;
    function capacity(space) {
        if (line && vertical) return columns;
        if (!line && design === "next") return 1 + Math.max(0, Math.floor((space - 78) / row)) * columns;
        return Math.max(1, Math.floor(space / row) * columns);
    }
    const reserved = total > capacity(h) ? 28 : 0;
    const limit = capacity(h - reserved);
    return { capacity: limit, pages: Math.ceil(total / limit), columns, reserved, compact: false };
}

export function headingFor(direction, index) {
    if (direction.heading === "down" || direction.heading === "up") return direction.heading;
    return index % 2 ? "down" : "up";
}

export function selectDirection(directions, id) {
    if (id == null || id === "") return directions[0];
    return directions.find(d => String(d.id) === String(id));
}

export function departuresAfter(rows, time, count) {
    const seen = new Map();
    return rows.filter(d => d.at > time).slice(0, count).map(d => {
        const key = JSON.stringify([d.at, d.line, d.dest, d.type, d.series]);
        const ordinal = seen.get(key) ?? 0;
        seen.set(key, ordinal + 1);
        return { ...d, pageId: key + "/" + ordinal, seconds: Math.ceil((d.at - time) / 1000) };
    });
}

export function railPosition(x, station, heading, exit = 112) {
    if (!Number.isFinite(x) || !(station > 0 && exit > station)) return null;
    const along = x <= station ? 50 * Math.max(0,x) / station
        : 50 + 50 * (Math.min(x,exit) - station) / (exit - station);
    return heading === "down" ? along : 100 - along;
}

