# Module architecture

[Specification](../MODULE_OVERHAUL_SPEC.md) · [Delivery plan](IMPLEMENTATION_PLAN.md)

## Ownership

The existing dashboard uses `common/ModuleHost/ModuleRenderer.jsx`, the editor's `moduleLibrary.jsx`, `moduleSizes.js` and a separate list in `ModuleSettings.jsx`. Replace their independent registration lists with one registry. Retain workspace scaling, geometry, drag handles, selections, undo, redo, duplication, recovery and versioned saves.

| Proposed location under frontend/src | Responsibility |
|---|---|
| `shared/modules/moduleRegistry.js` | Map stable type IDs to definitions. Expose metadata without mounting React components. |
| `shared/modules/moduleSettings.js` | Validate and resolve settings with ownership and provenance. |
| `shared/modules/moduleMigration.js` | Translate supported legacy keys and identifiers. |
| `shared/modules/useModuleSize.js` | Observe logical size and publish changes once per frame. |
| `common/ModuleHost/` | Resolve type, render shell, header, state, transitions and pager. Consolidate ModuleFrame and existing header behavior. |
| `common/Mini/` | Reusable static structural placeholders. |
| `modules/<type>/` | Config, layout resolver, Full, Mini, settings, styles, designs, hooks and sample fixtures. Keep existing folder names during rollout. |

## Definition contract

Each registration supplies a permanent type, localized label key, icon, allowed modes, design options by mode, absolute minimum, recommended and default dimensions, capabilities, schema, layout resolver and component references. Capabilities cover multiple instances, pagination, collapsible header and settings support. Derive built-in defaults from the property schema. Keep serializable validation rules separate from React imports so the Worker can enforce the same constraints.

Use lazy imports for Full and feature settings. A registry lookup must never start data access. Mini and the resolver must have no dependencies on Full, live hooks or request clients. Allow a temporary legacy renderer and a per-type rollout flag. The unknown-type fallback preserves the original payload.

For Weather, use `weather.config.js`, `weather.layout.js`, `WeatherModule.jsx`, `WeatherModule-Mini.jsx` and `WeatherSettings.jsx`. Put variant composition in `designs/`, shared sections in `components/` and static fixtures in `samples/`. Omit empty directories in smaller modules. Keep the chosen visual design distinct from functional mode. An incompatible combination uses a supported rendering fallback without erasing the stored preference.

## Render flow

1. Read the raw layout, normalize legacy fields and resolve authorized settings. Keep raw, draft and effective values separate.
2. Compute the effective logical rectangle and resolve section placement, spacing, visibility and capacity.
3. The dashboard mounts Full with a data adapter. Settings inject fixtures into the same presentation. The editor mounts Mini inside its existing interaction wrapper.
4. The host handles loading, stale, unavailable, error, empty and unsupported states. Domain components decide which sections and actions apply.
5. Keep focus, selected date, chart metric and page local to an instance. Remote data may be shared. Preserve stable React keys across resize and theme changes.

## Extension checklist

Add one descriptor and registration, EN/JA labels, schema, permitted combinations, responsive rules, Full/Mini/settings visuals and fixtures. Add authorized API support only for new data requirements. Verify discovery in dashboard, editor and settings without adding feature-specific lists to those consumers. See [responsive layout](RESPONSIVE_LAYOUT.md) and [data management](DATA_MANAGEMENT.md).
