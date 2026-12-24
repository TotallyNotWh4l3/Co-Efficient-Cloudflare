import { schemaFor, validValue } from "./moduleSchema.mjs";

const aliases = {
    weather: { mode: "view", locationId: "location" },
    transit: { mode: "view", departureCount: "count", lineColor: "colorMode", countdown: "timer" },
    schedule: { mode: "layout" },
    announcement: { mode: "view" },
};

export function aliasFor(type, key) {
    if (key === "showHeader") return "headerCollapsed";
    const map = Object.hasOwn(aliases, type) ? aliases[type] : null;
    return map && Object.hasOwn(map, key) ? map[key] : undefined;
}

export function supportsLayout(data) {
    return !!data && [undefined, 1, 2].includes(data.schemaVersion) &&
        [undefined, 1].includes(data.moduleConfigVersion);
}

// Translate only fields declared by the schema. The untouched raw layer remains
// the source of truth for compatibility, including unknown or invalid values.
export function readLayer(type, raw = {}) {
    const values = {};
    const invalid = [];
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { values, invalid };
    for (const [key, rule] of Object.entries(schemaFor(type) ?? {})) {
        const alias = aliasFor(type, key);
        const input = Object.hasOwn(raw, key) ? key : alias;
        if (!input || !Object.hasOwn(raw, input)) continue;
        let value = raw[input];
        if (input === alias) {
            if (key === "showHeader" && typeof value === "boolean") value = !value;
            if (type === "weather" && input === "view" && value === "conditions") value = "combined";
            if (type === "announcement" && value === "compact") value = "recent";
        }
        if (rule.kind === "source" && value === "") value = null;
        if (rule.kind === "integer" && typeof value === "string" && /^\d+$/.test(value)) value = Number(value);
        if (validValue(rule, value)) values[key] = value;
        else invalid.push(input);
    }
    return { values, invalid };
}
