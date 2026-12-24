import { aliasFor } from "./moduleMigration.mjs";
import { resolveSettings } from "./moduleSettings.mjs";
import { schemaFor } from "./moduleSchema.mjs";

// Existing feature hooks retain ownership of source selection and permissions.
// Never introduce a new location or stop from the projection.
export function legacyPresentation(module, defaults) {
    const { type, settings = {}, settingsLayers } = module;
    const schema = schemaFor(type);
    if (!schema || settingsLayers?.readOnly) return module;
    const layers = {
        personal: Object.hasOwn(defaults ?? {}, type) ? defaults[type] : {},
        layout: settingsLayers ? settingsLayers.layout : settings,
        instance: settingsLayers?.instance,
    };
    const { values, origins } = resolveSettings(type, layers);
    const projected = { ...settings };
    for (const [key, rule] of Object.entries(schema)) {
        if (rule.kind === "source") continue;
        if (key === "showHeader") {
            if (settingsLayers) {
                projected.showHeader = values.showHeader;
                delete projected.headerCollapsed;
            } else if (settings.headerCollapsed == null) projected.showHeader = values.showHeader;
            continue;
        }
        const target = aliasFor(type, key) ?? key;
        if (origins[key] === "builtin") {
            // Preserve feature defaults when a stored value was rejected.
            delete projected[target];
            delete projected[key];
            continue;
        }
        projected[target] = type === "announcement" && key === "mode" && values.mode === "recent"
            ? "compact" : values[key];
    }
    return { ...module, settings: projected };
}

