// Serializable rules shared by the dashboard and future Worker validators.
const all = ["personal", "layout", "instance"];
const authored = ["layout", "instance"];
const privateScopes = ["personal", "instance"];
const field = (kind, value, scopes = all, rules = {}) => ({ kind, default: value, scopes, ...rules });
const choice = (options, scopes) => field("choice", options[0], scopes, { options });
const flag = (value, scopes) => field("boolean", value, scopes);
const integer = (value, min, max) => field("integer", value, all, { min, max });
const source = field("source", null, authored);
const title = field("text", "", authored);
const common = { title, showHeader: flag(true, privateScopes) };
const pager = (seconds) => ({
    autoPagination: flag(false), paginationInterval: integer(seconds, 5, 60),
    pauseOnHover: flag(true), showPageIndicator: flag(true),
    pageTransition: choice(["fade", "none", "slide"]),
});
const schedule = {
    ...common, ...pager(15), design: choice(["grid", "cards", "activity"]),
    mode: choice(["month", "week", "upcoming"]), viewMode: choice(["absolute", "relative"]),
    weekOrientation: choice(["vertical", "horizontal"]), daysBefore: integer(0, 0, 30),
    horizonDays: integer(2, 1, 30),
};
const schemas = {
    clock: {
        ...common, design: choice(["centered", "split", "analog"]),
        hour12: flag(false), showSeconds: flag(true), showDate: flag(true),
    },
    weather: {
        ...common, ...pager(10), design: choice(["atmosphere", "instrument", "briefing"]),
        mode: choice(["combined", "current", "forecast"]),
        background: choice(["theme", "conditions"], privateScopes),
        locationId: source, schoolStart: field("time", "08:30"), schoolEnd: field("time", "15:30"),
    },
    transit: {
        ...common, ...pager(10), design: choice(["timetable", "next", "tickets"]),
        mode: choice(["board", "line"]), orientation: choice(["horizontal", "vertical"]),
        stopId: source, directionId: source, departureCount: integer(5, 1, 12),
        lineColor: choice(["mono", "theme"]), countdown: choice(["seconds", "minutes"]),
    },
    schedule,
    todaySchedule: { ...schedule, ...pager(10), mode: choice(["upcoming"]) },
    announcement: {
        ...common, ...pager(15), design: choice(["feed", "cards", "spotlight"]),
        mode: choice(["recent", "extended"]),
    },
    placeholder: { title },
};

export function schemaFor(type) {
    return typeof type === "string" && Object.hasOwn(schemas, type) ? schemas[type] : null;
}

export function validValue(rule, value) {
    switch (rule.kind) {
        case "boolean": return typeof value === "boolean";
        case "choice": return rule.options.includes(value);
        case "integer": return Number.isInteger(value) && value >= rule.min && value <= rule.max;
        case "text": return typeof value === "string";
        case "time": return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
        case "source": return value === null || (typeof value === "string" && !!value.trim()) ||
            (Number.isSafeInteger(value) && value >= 0);
        default: return false;
    }
}
