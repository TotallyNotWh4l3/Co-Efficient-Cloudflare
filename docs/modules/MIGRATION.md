# Compatibility and rollback

[Specification](../MODULE_OVERHAUL_SPEC.md) · [Delivery gates](IMPLEMENTATION_PLAN.md)

## Storage contract

Keep layout geometry `schemaVersion: 2` and introduce `moduleConfigVersion: 1` separately on the layout data object. Handle unversioned personal defaults and instance rows with equivalent storage adapters. Keep existing theme format. Introduce draft schema 2 while supporting schema 1 recovery.

Reuse `layout_resources`, `user_layout_preferences`, `user_layout_presentation`, `user_layout_module_settings`, `user_settings` and `weather_cache`. No mandatory D1 schema change is currently identified. If required, use additive, independently deployable changes with verified recovery.

1. Preserve the raw source, scope and revision. Check future schema versions before calling baseline geometry normalization, which treats non-v2 input as legacy. Unsupported future versions are read-only.
2. Use existing Worker grid conversion for recognized legacy geometry. It preserves IDs and settings, expands the canvas and incorporates old gaps and padding. Avoid applying spacing twice.
3. Normalize known settings in each layer separately. Prefer canonical keys within a layer. Validate type, value, permissions and source access. Preserve safe unknown properties without executing or applying them.
4. Resolve effective settings for presentation only. Persist the normalized edited resource on intentional save. Opening, viewing or rendering never rewrites stored resources. A personal save never rewrites a shared layout.
5. Verify idempotence and stable IDs. Preserve old explicit values even where they may have been copied from defaults. Do not infer intent from equality. Keep legacy out-of-scope values through compatibility handling until an authorized edit or reset. Never transfer them into someone else's personal defaults.

## Conversion matrix

| Existing | Canonical behavior |
|---|---|
| Clock `hour12`, `showSeconds`, `showDate` and title | Preserve. Missing design/header follows resolution. |
| Weather `view` | Map to `mode`. Legacy `conditions` becomes `combined` to preserve the old renderer's visible behavior. Keep current, combined and forecast. |
| Weather `location` | Resolve to `locationId` within authorized options. Retain inaccessible references for recovery. Preserve schoolStart, schoolEnd and title. |
| Transit `view`, `count`, `colorMode`, `timer` | Map to `mode`, `departureCount`, `lineColor`, `countdown`. Keep stopId, directionId and orientation. Horizontal and vertical are orientations of line mode. |
| Schedule `layout` | Map to `mode`. Keep viewMode, weekOrientation, daysBefore and title. |
| `todaySchedule` | Convert to `schedule` with upcoming mode and two-day horizon. Retain ID, rectangle and associated overrides. Keep defaults specific to this legacy mode from affecting ordinary calendars. |
| Announcement `view` | Map compact to recent and extended to extended under `mode`. Preserve singular type and unrelated status or permissions. |
| Unknown type | Keep type, ID, rectangle and safe original settings. Render UnsupportedModule and read-only compatibility details. Allow authorized removal or replacement. |

Apply aliases to override keys as well as layout settings. When resetting a migrated value remove any superseded alias in the same scope so it cannot reappear. Avoid new canonical writes until Worker validation and old-client protection are deployed.

## Geometry and themes

Current Worker limits include 40 modules, 90,000 serialized layout characters, 8,192 per module settings object, unique IDs up to 64 characters, type names up to 40, canvas dimensions 8–16,384px, rectangles at least 8px, grid steps of 8 from 8–96px and gap/padding 0–200px. Rectangles must be in bounds and non-overlapping. Validate the final serialized payload, including new metadata. Show actionable errors without discarding drafts.

Preserve previously undersized rectangles. Offer a warning and essential view. Allow incremental enlargement. New and duplicate placements must satisfy new type minimums. Keep original theme colors, ownership, IDs, preferred selection and fonts. Resolve missing on-accent, directional, temperature, skeleton and readout tokens at runtime. Preserve unavailable-theme fallback.

## Recovery drafts

Read the v2 key first. For a matching user, network and layout, inspect `co-efficient-editor-draft-v1:` only when no v2 draft exists. Compare the old source signature with the original pre-adapter resource using the legacy editor's version and data serialization. Then validate geometry and normalize settings. Never compare a transformed payload to the legacy signature.

Offer recovery before overwriting. A changed source opens conflict handling with private-copy recovery when permitted. Retain the original on parse, quota or validation failure. Remove v1 only after verified v2 replacement or explicit discard. Never recover across account or network boundaries.

## Rollout and rollback

Deploy compatible readers, scoped validation and stale-client guards first. Keep existing endpoints operational. Reject writes that could drop newer fields, including whole-settings writes. Preserve optimistic layout version checks. Enable one renderer at a time with temporary flags. Check recovery and backups before enabling new writes.

If rendering fails, disable the affected renderer and retain compatible readers. If persistence fails, halt new-format writes, preserve drafts and compare affected records against verified recovery copies before any authorized repair. A legacy client may require a reverse adapter for canonical settings. Do not roll back the Worker to an incompatible reader. Retire flags only after both old and new payloads and rollback have been exercised.
