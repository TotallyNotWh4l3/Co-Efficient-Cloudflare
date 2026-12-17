# Phase 7 — Layout resources and visibility

Updated 2026-12-17. Baseline: `develop` at `c6a0d4066a18849b1b6e87175910c9f57efb6a3a`.

**Status: design confirmed; backend draft delivered separately; frontend integration pending.** This document supersedes conflicting target-design statements in the editor specification, UI overhaul and handoff. The existing API and data model documents remain descriptions of the committed legacy contract until cutover. Do not interpret this document as a deployed API contract.

## Confirmed product decisions

- Settings > Dashboard > Layout replaces Settings > Dashboard > Dashboard. A Modules page is reserved for later; do not implement it as part of this work.
- Layout library: Preset, Network and Private. The main selector supplies the preview, edit target, creation base and pending Apply target. Selection alone does not activate a layout.
- Create Layout and Edit Layout are separate actions. Creation uses a name input and a read-only `Based on: <selected layout name>` label alongside a Blank toggle. Blank ignores the selected base without clearing selection. Turning Blank off restores that base. Create & Edit opens an independent draft; cancellation must not publish a resource. Copies must not mutate their source.
- Preserve the old layout settings preview as a static preview, retaining Spacing and Padding sliders and removing Cell size. The editor retains its independent snap-grid control.
- Apply is at the bottom right. Saving a newly created or inactive layout does not activate it. Saving an already active layout updates its resource; live consumers should see committed changes only.
- Both themes and layouts use Private by default for all eligible roles. Moderators and managers can choose Network; regular users can create only Private. Presets are read-only. Owners manage their private resources; moderators and managers may manage network-shared resources in their own network, including those created by others. Enforce this on the server, not just in controls. Guest/display sessions remain read-only.
- Private resources follow the user across networks. Network resources are available within their associated network, subject to access rules. Global preferred IDs remain unchanged when unavailable; the effective resource temporarily falls back to the default. Explicit Apply replaces the layout preference. Theme selection continues to use the global theme preference.
- SQL schema changes are permitted. Preserve legacy data through numbered migrations. Coding takes priority over comprehensive testing; larger batches are permitted and refinements may follow.

## Draft backend (not merged or deployed)

Artifact: `co-efficient-phase7-backend-integration.zip`. Inspected archive contains migrations 0008–0010, `workers/src/modules/layouts/{routes,geometry}.js`, modified theme routes and Worker registration. The draft has not been verified against the running application.

### Data model

- `layout_resources`: text ID, nullable owner/network IDs, scope (`preset`, `private`, `network`), device (`desktop`, `phone`), name, JSON data, version and updated timestamp. Presets have neither owner nor network; private resources require an owner and no network; network resources require a network. A trigger deletes private resources with their owner. Network resources survive creator deletion; deleting the network deletes its resources.
- `user_layout_preferences`: user/device primary key, nullable layout ID and timestamp. Resource deletion clears the reference. Preferences are global, not per network.
- `0008_layout_resources.sql` creates the tables and indexes; `0009_import_legacy_layouts.sql` imports every legacy layout (including inactive rows) as `legacy-<id>`, retaining original JSON, revision, device and timestamp. Names include originating network, truncated to 100 characters. Most recently updated active row becomes the preferred layout per user/device (ID breaks ties).
- `0010_layout_presets.sql` seeds empty `default-desktop` and `default-phone` resources. Richer presets are deferred. Phone UI remains deferred.
- Legacy `layouts` remains intact. Do not run these migrations before cutover is coordinated: later legacy writes will not automatically propagate.

### Draft geometry contract

```json
{
  "schemaVersion": 2,
  "canvas": { "width": 1920, "height": 1080 },
  "gap": 16,
  "padding": 16,
  "modules": [
    { "id": "example", "type": "placeholder", "settings": {},
      "rect": { "x": 24, "y": 24, "width": 480, "height": 240 } }
  ]
}
```

Legacy conversion uses cell = gridSize × 8, stride = cell + gap, x = padding + (cellIndex mod columns) × stride, y = padding + floor(cellIndex / columns) × stride, width = w × stride − gap, height = h × stride − gap. The canvas expands to fit original rectangles plus padding instead of clipping. Conversion occurs on API reads; imported JSON is unchanged until a v2 save. Default canvas is 1920×1080 desktop, 1080×1920 phone in the draft. Grid precision is independent of geometry (8–96, default 24). Its persistent representation and exact spacing/padding semantics remain to be finalized.

### Draft API

All draft layout routes require authentication and at least User role. Paths relative to `/api/layouts`:

| Method/path | Request / result |
|---|---|
| GET `/` | Optional device query (desktop default). Returns `{layouts, preferredId, activeId}`; active falls back to `default-<device>` when preference unavailable. |
| POST `/` | `{name, scope?, device?, data}`; defaults private/desktop; creates resource (201), does not apply. |
| PUT `/:id` | `{name, data, version}`; whole-resource save, conditional revision update; 409 on conflict. |
| POST `/:id/apply` | Upserts preference for resource device; returns `{activeId}`. |
| DELETE `/:id` | Deletes editable resource; returns `{success:true}`. |

Resource response: `id`, `name`, `scope`, `device`, `ownerId`, `networkId`, `version`, `data`, `editable`. Draft validates integer rectangle geometry, canvas dimensions 8–16384, minimum rectangle dimension 8, bounds, non-overlap, distinct module IDs, up to 40 modules, settings JSON length up to 8192 and layout JSON length up to 90000 (JS string length, not UTF-8 bytes). Names max 100 characters. Missing/invisible resource returns 404, disallowed editing 403. No separate rename endpoint (PUT updates name).

### Theme draft

Theme creation defaults to private; private limit changes from per-network to 20 per user globally; owners can edit private themes across networks; network editing requires manager or above in that network; built-ins are read-only. Existing theme schema still has a required network ID, so private theme survival when the originating network is deleted needs review. Existing visibility helper and theme sync behaviour need verification.

## Implementation status and remaining work

| Area | Status |
|---|---|
| Editor phases 1–6 and polish 8A | Committed; user reported local checks passed |
| Schema, migration, layout API, conversion, default presets, theme route changes | Written in separate backend draft; not merged or runtime-tested |
| Layout settings UI and resource service | Pending |
| Theme visibility UI | Pending |
| Editor resource loading, local draft and revision-aware save integration | Pending |
| Live logical-geometry rendering and explicit activation | Pending |
| English/Japanese labels | Pending |
| Guest/display assignments and compatible read paths | Pending |
| Comprehensive testing and deployment | Pending |

## Integration risks and acceptance checks

- Legacy dashboard routes still use separate storage. Connect all active read/write paths before deployment; prevent module settings or legacy routes from silently writing obsolete data.
- New API currently rejects guest/display roles entirely. Preserve fixed read-only assignments without exposing private resources; decide how legacy assignments map to resource IDs.
- Verify network hierarchy and administrator access rules against existing auth/visibility helpers. Draft layout visibility uses exact network equality. Do not infer parent sharing without an explicit decision.
- Verify shared-layout synchronization and private cross-network theme synchronization; layout draft has no sync counter updates.
- Network-shared layout module settings must not expose private or foreign-network resources. Resolve inaccessible references with safe fallbacks. Review existing location IDs and per-network module settings.
- Verify migration on realistic data, including oversized canvases, invalid legacy rectangles, duplicate IDs, version conflicts and layout deletion. Converted layouts larger than the draft API limit need explicit handling.
- Check slider semantics, grid persistence, empty presets, cancellation and draft recovery, save vs Apply, editing active/inactive layouts, network-switch fallback/restoration, role checks and both languages. Ensure editor renders static placeholders and makes no layout writes before Save.
- Confirm new Worker files match the baseline before applying; the previous backend draft was not independently compared byte-for-byte to the baseline.
- Do not apply remote migrations or deploy until integration is ready. After local regression testing, deploy and verify backend/D1/R2 after app rename and subdomain change.

## Workflow

GitHub is read-only for assistant work; user tests and commits. Check latest develop before changes. Deliver repository-relative ZIP patches with extraction instructions; never commit, push, migrate remotely or deploy automatically. Routine implementation choices can be made without interruption; material design questions may be raised during coding. Document deviations and unverified work.
