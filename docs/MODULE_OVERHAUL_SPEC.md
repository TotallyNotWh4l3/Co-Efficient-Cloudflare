# Module overhaul — design specification

**Project:** Co:Efficient · Cloudflare edition  
**Date:** 2026-12-17  
**Status:** Design discussion; implementation not started.

This document establishes the next workstream following the layout-resource and editor overhaul. It records the design direction agreed in discussion, not a claim that the module overhaul is implemented. It complements [UI_Overhaul.md](UI_Overhaul.md), [DESIGN_TOKENS.md](DESIGN_TOKENS.md), [DASHBOARD_EDITOR_SPEC.md](DASHBOARD_EDITOR_SPEC.md) and [PHASE7_LAYOUT_RESOURCES.md](PHASE7_LAYOUT_RESOURCES.md).

## 1. Workflow

1. Create and maintain this specification.
2. Decide shared architecture, settings and visual rules together.
3. Design each module collaboratively, comparing visual alternatives with its current UI.
4. Confirm each design, including its header states, sizing, settings and miniature representation.
5. Implement the shared foundation and approved designs.
6. Test and refine the integrated result, including both languages and multiple themes.

Do not treat illustrative mockups or proposed settings as approved implementation contracts. Record decisions here as they are made. The order of individual module designs is still open.

## 2. Confirmed direction

- The current live modules predate the general UI overhaul. Redesign them as part of the same product, using the existing theme and shared-control system.
- Headerless presentation is the primary visual target. Modules must also remain compatible with their collapsible headers; visible and collapsed states should both feel intentional.
- Consider one or two additional selectable designs for suitable modules. Do not require alternate designs for every module.
- Keep distinct functional modes, such as Transit departure board and train-line visualization, separate from purely visual design choices.
- Replace generic editor placeholders with structural miniatures that retain the actual module's UI containers, layout, proportions, spacing and borders while removing the content.
- Miniatures must support the relevant module modes and settings, without mounting live modules or fetching data.
- Design the live and miniature representations together, avoiding a second redesign of the editor previews later.
- Provide English and Japanese UI; do not translate user-entered titles or data.

## 3. Existing design reference

The user supplied two full-dashboard screenshots on December 17: the same dashboard with headers visible and with headers collapsed. These are references to the pre-overhaul visual design, not mandatory layouts. A separate Weather screenshot demonstrates combined, current-conditions-only and forecast-only arrangements. Preserve functional capability while revisiting presentation.

The current dashboard includes Clock, Weather, Transit, Schedule, Today & Tomorrow, Announcements and Placeholder. The screenshots show multiple instances of Weather and Transit configured differently within one layout. This is an important use case; a module type must not be limited to one instance or one display mode per dashboard.

## 4. Shared shell and visual language — to decide

Use existing design tokens, shared Ark UI-based controls, Lucide icons, Comfortaa / Zen Maru Gothic and accessible focus states. Avoid inventing a parallel control system. Respect custom themes and reduced-motion preferences. The shell should be content-first: the content must remain coherent with its header collapsed, and a visible header must not obscure or overlap it.

| Topic | Proposed direction | Status |
|---|---|---|
| Outer shell | Shared surface, border, radius and padding conventions | Discuss |
| Header | Hidden/collapsed and visible; preserve existing collapse behaviour | Direction agreed; exact interaction open |
| Compact vs full header | Optional additional state only if justified | Not approved |
| Actions | Accessible in both header states; avoid losing essential actions | Discuss |
| Density | Common spacing scale; optional density choice where useful | Not approved |
| Colours | Theme tokens; semantic colours where required | Discuss |
| Responsiveness | Adapt to allocated module dimensions and header height | Direction agreed; exact breakpoints open |
| Overflow | No unintended clipping; intentional scrolling where appropriate | Discuss |

Do not hard-code the dark theme from the old screenshots as the only new design. Headerless must not mean inaccessible controls: decide placement of creation, navigation, filtering and settings actions during each module design. Phone Mode remains a separate deferred workstream unless explicitly reopened.

## 5. Module inventory and design agenda

These are design candidates, not approved variants or exhaustive existing setting lists. Inspect actual component source before specifying controls or replacing a feature.

| Module | Existing source entry point | Design discussion |
|---|---|---|
| Clock | `frontend/src/modules/clock/ClockModule.jsx` | Time-first design; centered or split date/time; optional alternate design; readability at small sizes. |
| Weather | `frontend/src/modules/weather/WeatherModule.jsx` | Combined, current and forecast arrangements; weather-dependent backgrounds; metric panels, forecast tabs, day cards and chart; alternative visual treatments. |
| Transit | `frontend/src/modules/transit/TransitModule.jsx` | Departure board and vertical train-line visualization; preserve direction and station context, next-departure information and multiple instances; optional compact board. |
| Schedule | `frontend/src/modules/schedule/ScheduleModule.jsx` | Calendar navigation, event presentation and add-event access; possible agenda design; headerless action placement. |
| Today & Tomorrow | `frontend/src/modules/schedule/TodayScheduleModule.jsx` | Two-day sections, empty states, efficient use of height; evaluate whether an alternate design is worthwhile. |
| Announcements | `frontend/src/modules/announcements/AnnouncementModule.jsx` | Category filters, feed cards, unread/pinned states and role-appropriate actions; possible compact list. |
| Placeholder | Existing editor/module registry | Simple utility representation; no alternate design required unless needed. |

For each module, record the following before implementation: current capabilities, approved visual mockup(s), supported functional modes, approved visual variants, header states/actions, size/overflow behaviour, settings and defaults, miniature structure, localization, accessibility and regression cases.

## 6. Structural miniatures

### Definition

A miniature is a content-free structural representation of the actual module, not a generic rectangle, a different minimalist UI or a live module with dummy data. It should show where the UI containers are and how they respond to configuration and size.

| Retain | Remove |
|---|---|
| Outer shell and nested panels | Real and sample data values |
| Proportions, spacing, borders, radii | Internal text, labels and timestamps |
| Tabs, buttons, cards and chart containers | Content icons, chart data lines and moving indicators |
| Theme-aware background and accent roles | Network requests, polling, timers and subscriptions |
| Mode-specific structural elements | Internal interactivity and live animation |

Examples: Weather retains metric containers, tab shapes, day-card grid and chart panel, without temperatures, labels, weather icons or chart lines. Transit line mode retains the track and station-marker structure, without station names, live trains or departure information. Schedule retains calendar cells; Announcements retains feed-card shapes; Clock retains the shell and structural regions without displaying a live time. Exact treatment of each is subject to the approved live design.

The editor overlay may still show module identity, geometry, selection state and handles. These are editor controls, not contents of the miniature. Miniatures must not capture pointer input intended for the editor. Changes to draft settings, header state, functional mode, visual style, allocated dimensions and theme should immediately update the relevant miniature without writing to the server.

### Proposed source organization

```text
frontend/src/modules/weather/
├── WeatherModule.jsx
├── WeatherModuleMini.jsx
├── weather-module.css
└── weather-module-mini.css
```

Use the same pattern alongside other existing live module components, adapting file names to their actual conventions. `Mini` is the proposed suffix. Share structural CSS and pure layout helpers where practical, so the live and miniature versions do not drift. Do not import live data hooks or mount live components from miniature renderers. A shared registry mapping module types to live renderer, miniature renderer and settings metadata is proposed; its exact location and interfaces are open.

Possible reuse: editor canvas, module library, saved-layout thumbnails and Layout settings preview. Decide the detail appropriate to each scale; tiny thumbnails may need a lighter representation for readability and performance.

## 7. Module settings — design pending

The reserved **Settings → Dashboard → Modules** page and the layout editor's module-properties inspector are related but distinct surfaces. The proposed model is a defaults page for module types and instance-level controls inside the editor. This is not yet confirmed. The temporary advanced JSON editor should be replaced in ordinary workflows with appropriate controls once their schemas are decided.

Discuss:

- Which settings belong to personal defaults, saved layout definitions and per-instance overrides.
- Which settings are global and which depend on the active network (e.g. location, transit stop or other network-owned resources).
- How personal defaults interact with shared layouts and explicit instance settings. A suggested inheritance order is built-in defaults → personal defaults → explicit instance overrides; confirm before implementing.
- Header visibility/collapse preference and whether it is personal, saved per instance or both.
- Separate identifiers for visual style and functional display mode. Avoid ambiguous names such as Variant A in the final user interface.
- Reset behaviour, validation, unavailable-resource fallback, migration of existing settings and backwards compatibility.
- Whether settings are applied immediately on the Modules page or explicitly saved. Editor modifications remain draft-only until Save, according to Phase 7.

Do not silently change the scope of existing preferences. Network-shared layout definitions must not be mutated by users' personal runtime settings; maintain server-side authorization and existing revision checks. Review the actual Phase 7 implementation before defining new persistence fields or migrations.

## 8. Design and implementation sequence — proposed

- Shared design decisions: shell, header states, spacing, typography, action placement, responsive rules, settings ownership and registry.
- Collaborative module designs: compare live mockups with and without header; choose optional variants and matching miniature mockups.
- Implementation foundation: shared structural styles, settings metadata, miniature renderer interface and appropriate shared controls.
- Module implementation: live renderer and matching miniature together, including existing functional modes and approved variants.
- Settings integration: defaults/instance controls, persistence and localization.
- Review: integration, responsive layouts, guest/display behaviour and regression testing.

The project currently prioritizes coding and defers comprehensive testing until an integrated batch, but each approved design must have acceptance criteria. No deployment or migration execution is authorized by this document.

## 9. Acceptance checklist (target)

- [ ] Each module is usable and coherent with header visible and collapsed.
- [ ] Essential actions remain accessible in both states; guest/display sessions retain read-only restrictions.
- [ ] Existing functional modes and multiple differently configured instances continue to work.
- [ ] Approved alternate designs are selectable and persist at the agreed scope.
- [ ] Editor miniatures match structural arrangements, selected modes, header states and themes, without live data or side effects.
- [ ] Resize, selection, drag, snapping and undo/redo work without regressions.
- [ ] No editor layout mutation occurs before Save; personal settings do not modify shared definitions.
- [ ] Light, dark and custom themes, both languages, keyboard navigation and reduced motion are checked.
- [ ] Existing settings migrate or retain compatible defaults without silent loss.
- [ ] Relevant API, data model, handoff and UI documentation are updated if implementation contracts change.

## 10. Decision log

| Date | Decision | Status |
|---|---|---|
| 2026-12-17 | Redesign existing modules; headerless-first with collapsible-header compatibility; consider extra selectable designs. | Direction agreed |
| 2026-12-17 | Miniatures preserve UI boxes/structure and omit contents; colocate with live module source. | Direction agreed; naming and sharing details proposed |
| 2026-12-17 | Documentation first, decide details together, then collaboratively design modules. | Agreed workflow |
| Pending | Shared shell, exact header states and action placement. | Open |
| Pending | Settings page scope, inheritance and persistence. | Open |
| Pending | Individual module variants, visual designs and miniature contracts. | Open |

## 11. Implementation status

No module overhaul source changes are included in this document. The last verified remote `develop` baseline during drafting was `5ba39dbd0a68641511e8a024fb2e3f9bc08377d8`. The integrated Phase 7 and subsequent local UI patches were delivered separately; the user's latest local commit was not yet visible on the remote at this check. Recheck `develop` before modifying application code. This spec does not mark Phase 7 runtime testing or deployment complete.
