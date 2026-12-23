import { schemaFor } from "./moduleSchema.mjs";
import { aliasFor, readLayer } from "./moduleMigration.mjs";

// Review stored keys without resolving or exposing any source values.
export function layoutOverrides(type, raw = {}) {
    const keys = [];
    const legacy = [];
    const invalid = [];
    const rejected = new Set(readLayer(type,raw).invalid);
    for (const [key,rule] of Object.entries(schemaFor(type) ?? {})) {
        if (!rule.scopes.includes("layout")) continue;
        const alias = aliasFor(type,key);
        const hasAlias = alias && Object.hasOwn(raw,alias);
        if (!hasAlias && !Object.hasOwn(raw,key)) continue;
        keys.push(key);
        if (hasAlias) legacy.push(key);
        if (rejected.has(key) || rejected.has(alias)) invalid.push(key);
    }
    return { keys, legacy, invalid };
}

export function restoreLayout(type, raw, fields = layoutOverrides(type,raw).keys) {
    const next = {...raw};
    const allowed = new Set(layoutOverrides(type,raw).keys);
    for (const key of fields) {
        if (!allowed.has(key)) continue;
        delete next[key];
        const alias = aliasFor(type,key);
        if (alias) delete next[alias];
    }
    return next;
}
