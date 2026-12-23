import { schemaFor, validValue } from "./moduleSchema.mjs";
import { aliasFor, readLayer } from "./moduleMigration.mjs";

const scopes = ["personal", "layout", "instance"];

export function resolveSettings(type, layers = {}, { through = "instance", authorize } = {}) {
    const schema = schemaFor(type);
    if (!schema) return null;
    if (!scopes.includes(through) && through !== "builtin") throw new RangeError("Unknown scope");
    const values = {};
    const origins = {};
    const issues = [];
    for (const [key, rule] of Object.entries(schema)) {
        values[key] = rule.default;
        origins[key] = "builtin";
    }
    for (const scope of scopes.slice(0, scopes.indexOf(through) + 1)) {
        const { values: layer, invalid } = readLayer(type, layers[scope]);
        for (const key of invalid) issues.push({ scope, key, reason: "invalid" });
        for (const [key, value] of Object.entries(layer)) {
            if (!schema[key].scopes.includes(scope)) {
                issues.push({ scope, key, reason: "scope" });
                continue;
            }
            values[key] = value;
            origins[key] = scope;
        }
    }
    // Source IDs alone never confer access. Validate after resolving the
    // winning layer so a restricted reference cannot reveal another source.
    for (const [key, rule] of Object.entries(schema)) {
        if (rule.kind !== "source" || values[key] === null) continue;
        if (authorize?.(type, key, values[key], { ...values }) !== true) {
            issues.push({ scope: origins[key], key, reason: "unavailable" });
            values[key] = null;
        }
    }
    if (type === "transit" && values.stopId === null) values.directionId = null;
    return { type: type === "todaySchedule" ? "schedule" : type, values, origins, issues };
}

// Return a new sparse draft. Never persist this object through the legacy PATCH.
export function editLayer(type, layers, scope, key, action, authorize) {
    const schema = schemaFor(type);
    if (!schema || !Object.hasOwn(schema, key) || !schema[key].scopes.includes(scope)) {
        throw new RangeError("Field unavailable in this scope");
    }
    const next = { ...layers[scope] };
    delete next[key];
    const alias = aliasFor(type, key);
    if (alias) delete next[alias];
    if (action.op === "remove") return next;
    if (action.op !== "set" || !validValue(schema[key], action.value)) throw new TypeError("Invalid edit");
    const through = scopes[scopes.indexOf(scope) - 1] ?? "builtin";
    const lower = resolveSettings(type, layers, { through, authorize });
    if (schema[key].kind === "source" && action.value !== null) {
        const candidate = resolveSettings(type, { ...layers, [scope]: { ...next, [key]: action.value } },
            { through: scope, authorize });
        if (candidate.values[key] !== action.value) throw new RangeError("Source unavailable");
    }
    if (lower.values[key] !== action.value || lower.issues.some(i => i.key === key && i.reason === "unavailable")) {
        next[key] = action.value;
    }
    return next;
}
