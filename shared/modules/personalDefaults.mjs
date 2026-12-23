import { schemaFor, validValue } from "./moduleSchema.mjs";
import { aliasFor } from "./moduleMigration.mjs";

const names = (type,key) => [key,aliasFor(type,key)].filter(Boolean);
const own = (obj,key) => Object.hasOwn(obj,key);
export function personalKeys(type) {
    const schema = schemaFor(type);
    return Object.keys(schema ?? {}).filter(key => schema[key].scopes.includes("personal"));
}

// Keep unknown extensions and old layout-only fields intact.
export function restorePersonal(type, draft) {
    const result = { ...draft };
    for (const key of personalKeys(type)) for (const name of names(type,key)) delete result[name];
    return result;
}

export function personalChanges(type, before, draft) {
    const edits = [];
    for (const key of personalKeys(type)) {
        const keys = names(type,key);
        if (keys.every(k => own(before,k) === own(draft,k) && before[k] === draft[k])) continue;
        const expected = Object.fromEntries(keys.filter(k => own(before,k)).map(k => [k,before[k]]));
        const change = own(draft,key) ? { op:"set", value:draft[key] } : { op:"remove" };
        edits.push({ type,key,expected,...change });
    }
    return edits;
}

export class DefaultsConflict extends Error {}

export function applyPersonalChanges(defaults, edits) {
    if (!Array.isArray(edits) || !edits.length || edits.length > 128) throw new RangeError("Invalid batch");
    const next = { ...defaults };
    const seen = new Set();
    for (const edit of edits) {
        const {type,key,op,value,expected} = edit ?? {};
        const id = JSON.stringify([type,key]);
        if (!personalKeys(type).includes(key) || seen.has(id) || !expected || typeof expected !== "object" ||
            Array.isArray(expected)) throw new RangeError("Invalid field");
        seen.add(id);
        const rule = schemaFor(type)[key];
        if (op === "set" ? !validValue(rule,value) : op !== "remove" || own(edit,"value"))
            throw new RangeError("Invalid operation");
        const layer = { ...next[type] };
        for (const name of names(type,key)) {
            if (own(expected,name) !== own(layer,name) || JSON.stringify(expected[name]) !== JSON.stringify(layer[name]))
                throw new DefaultsConflict("Field changed");
            delete layer[name];
        }
        if (op === "set" && value !== rule.default) layer[key] = value;
        if (Object.keys(layer).length) next[type] = layer;
        else delete next[type];
    }
    return next;
}
