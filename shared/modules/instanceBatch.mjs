import { schemaFor, validValue } from "./moduleSchema.mjs";
import { aliasFor, readLayer } from "./moduleMigration.mjs";

export function namesFor(type, key) {
    return [key, aliasFor(type,key)].filter(Boolean);
}

export function instanceDiff(type, before, after) {
    const changes = [];
    for (const [key,rule] of Object.entries(schemaFor(type) ?? {})) {
        if (!rule.scopes.includes("instance")) continue;
        const keys = namesFor(type,key);
        if (keys.every(k => Object.hasOwn(before,k) === Object.hasOwn(after,k) && before[k] === after[k])) continue;
        changes.push(Object.hasOwn(after,key) ? { op:"set", key, value:after[key] } : { op:"remove", key });
    }
    return changes;
}

// Validate the complete request before creating any database statements.
export function planBatch(modules, existing, edits) {
    if (!Array.isArray(edits) || !edits.length || edits.length > 40) throw new RangeError("Invalid target count");
    const seen = new Set();
    return edits.map(edit => {
        const module = modules.find(m => m.id === edit?.moduleId);
        if (!module || module.type !== edit.type || seen.has(module.id)) throw new RangeError("Invalid target");
        seen.add(module.id);
        const type = module.type, schema = schemaFor(type);
        if (!schema || !Array.isArray(edit.operations) || !edit.operations.length || edit.operations.length > 32)
            throw new RangeError("Invalid operations");
        const before = existing.get(module.id) ?? {};
        const clear = edit.operations[0]?.op === "clear";
        const after = clear ? {} : { ...before };
        const touched = new Set();
        const remove = new Set();
        const set = [];
        for (const action of edit.operations) {
            if (action?.op === "clear" && action === edit.operations[0] && Object.keys(action).length === 1) {
                continue;
            }
            const key = action?.key;
            if (typeof key !== "string" || !Object.hasOwn(schema,key) || !schema[key].scopes.includes("instance")
                || touched.has(key)) throw new RangeError("Unknown or repeated key");
            touched.add(key);
            for (const name of namesFor(type,key)) {
                remove.add(name);
                delete after[name];
            }
            if (action.op === "remove" && !Object.hasOwn(action,"value")) continue;
            if (action.op !== "set" || !validValue(schema[key],action.value)
                || (typeof action.value === "string" && action.value.length > 256)) throw new RangeError("Invalid value");
            after[key] = action.value;
            set.push([key,action.value]);
        }
        // A previous direction cannot follow a stop change.
        if (type === "transit" && touched.has("stopId") && !touched.has("directionId")) {
            remove.add("directionId");
            delete after.directionId;
        }
        const effective = { ...readLayer(type,module.settings).values, ...readLayer(type,after).values };
        if (type === "transit" && touched.has("stopId") && Object.hasOwn(after,"stopId") && after.stopId !== module.settings?.stopId &&
            !Object.hasOwn(after,"directionId") && module.settings?.directionId != null) {
            after.directionId = null;
            remove.add("directionId");
            set.push(["directionId",null]);
            effective.directionId = null;
        }
        if (JSON.stringify(after).length > 8192) throw new RangeError("Settings too large");
        return { module, clear, remove:[...remove], set, after, effective };
    });
}
