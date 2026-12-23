# Module overhaul implementation plan

[Specification](../MODULE_OVERHAUL_SPEC.md) · [Handoff](../HANDOFF.md)

**Baseline** — develop at `c8a50f1`, December 22, 2026. Checked boxes indicate completed planning or verified implementation. Leave production boxes open until evidence is recorded. Keep changes reviewable by phase. The owner runs application tests and commits. No automatic commit, push or deployment.

## Completed design work

- [x] Module, settings and Mini galleries available as visual references.
- [x] Full and Mini responsive comparison visually approved.
- [x] Architecture decisions 1–8 approved and consolidated.
- [x] Production dependencies, migration safeguards and acceptance criteria documented.

## 1. Shared UI and tokens — start here

Depends on the approved [UI inventory](SHARED_UI.md).

**Phase 1 progress** (December 23, 2026). The foundation patch is on develop at
`f478b50` and the owner reported testing it. Follow-up patch adds the theme palette,
compact sort toggle, nested menu/tooltip positioning, and shared feedback
primitives. Its runtime verification is pending. Install frontend dependencies
with `npm --prefix frontend install` before testing and commit the resulting
lockfile with the patch. Explicitly review the new palette and existing control
consumers before marking the phase accepted.

- [ ] Inventory existing variable names and consumers. Add compatible surface, on-accent, semantic icon, spacing, radius, motion and typography aliases.
- [ ] Extend Button and FormField. Add IconButton and normalize value callbacks with backward-compatible adapters. Verify existing settings pages before migrating more callers.
- [ ] Refine choice controls, Slider, Select, RadioGroup, NumberInput, MultiSelect, overlays and feedback. Wire specialist libraries as needed.
- [ ] Verify keyboard operation, nested overlays, stable restore slots, centered radio dots, readable accent states, EN/JA and light/dark/custom themes.

## 2. Registry, host and compatibility foundation

Depends on phase 1 core controls. Follow [architecture](ARCHITECTURE.md), [configuration](CONFIGURATION.md) and [migration](MIGRATION.md).

- [ ] Register existing types and temporary legacy renderers. Prove one registration drives renderer, editor and settings discovery. Preserve unsupported types.
- [ ] Add schema validation, scoped resolution, read adapters, fixture tests and old-client guards before any canonical writes.
- [ ] Add the host, responsive measurement, Mini primitives, header states and shared pagination scheduler. Separate editor gestures from content.
- [ ] Establish TanStack Query, access scope, cancellation and sync invalidation. Test isolation with delayed responses before enabling live consumers.

## 3. Clock — first production module

Depends on phase 2. Use [Full and Mini rules](RESPONSIVE_LAYOUT.md).

- [ ] Deliver Centered, Split and Analog with shared server time, localized dates and existing time preferences.
- [ ] Compare Full and independent Mini at small, wide, square and tall dimensions, breakpoint boundaries and three zoom levels. Confirm no paging or Mini requests.
- [ ] Verify switching back to legacy with saved Clock settings before adopting the pattern elsewhere.

## 4. Weather

Depends on Clock acceptance, shared cache and pager.

- [ ] Implement designs, three display modes, authorized location resolution, weather backgrounds, Meteocons, metrics, forecast and chart navigation.
- [ ] Check high/low arrows, unit and selected-tab contrast, unavailable sources and aligned refresh. Five instances across two locations issue two initial Weather reads.
- [ ] Check page composition at each constrained size and confirm no new reads on design change or resize.

## 5. Transit

Depends on the shared cache and responsive host. Roll out after Weather verification.

- [ ] Support board and both line orientations, preserve selected station and direction, keep local countdowns and correct expired-departure behavior.
- [ ] Verify independent instances, segment paging, semantic arrows, timetable invalidation and no per-second requests.

## 6. Schedule and Upcoming Events

Depends on phase 2 compatibility adapters and [pagination](PAGINATION.md).

- [ ] Implement month, week and upcoming modes. Preserve event details, date ranges, orientation, filters, creation dialogs and permission checks.
- [ ] Verify period navigation independently of page changes, midnight rollover and legacy Today & Tomorrow ID/override retention.

## 7. Announcements

Depends on phase 2 authorization, cache and feedback controls.

- [ ] Implement feed, cards and Spotlight. Preserve categories, unread state, pinned ordering and authorized creation, editing and archive actions.
- [ ] Verify anchor retention, detail dialogs, optimistic read rollback and no restricted content after context changes.

## 8. Settings and editor integration

Depends on phases 3–7 and compatible Worker endpoints.

- [ ] Add per-key reset, bulk clear and validated atomic batch apply. Prove failures leave drafts and unrelated preferences intact.
- [ ] Implement personal defaults, inspector and quick settings, real proportional target preview, sample-only Full previews and bilingual controls.
- [ ] Verify shared edit warnings, ownership, optional copy of personal customizations, fresh duplicate IDs, stable original IDs, 409 handling and fallback without preference loss.
- [ ] Integrate independent Mini into selection, resize, pan, multi-select, duplication and history. Verify zero module reads and measure responsiveness with 1, 10 and 40 modules.

## 9. Migration, verification and cleanup

Depends on all previous phases. Run compatibility checks from phase 2 onward. See [data acceptance](DATA_MANAGEMENT.md#acceptance-targets).

- [ ] Exercise legacy grid data, v2 geometry, old defaults and overrides, inaccessible sources, unknown modules, undersized rectangles, custom themes and future-version protection.
- [ ] Recover valid v1 and v2 drafts. Check stale source, corrupted draft, storage failure, explicit discard and account isolation.
- [ ] Verify no write on read, repeated normalization, save and reload, conflict handling, old-client rejection and rollback with a current payload.
- [ ] Verify keyboard, focus, reduced motion, locale, host states, fresh/stale/offline behavior, hidden-tab resume and role/network changes.
- [ ] Record evidence per phase with commit, environment, cases, result and open issues. Confirm recovery before removing legacy paths, temporary flags and obsolete imports. Update the overview and handoff.

Tasks, Micro, Phone Mode and persistent offline caches remain deferred. Track deployment separately from implementation acceptance.
