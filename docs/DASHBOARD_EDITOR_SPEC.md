# Dashboard Layout Editor — Design Specification

**Project:** Co:Efficient · Cloudflare edition  
**Date:** 2026-12-16  
**Status:** Agreed design direction; implementation pending.

This document defines the target editor, not the current implementation. It supersedes earlier editor design proposals where they conflict, but does not replace the existing API or storage contracts until implementation and migration are complete.

## 1. Goals

- Provide a dedicated full-screen editing environment with precise, flexible placement and resizing.
- Preserve dashboard geometry across browser windows, monitor resolutions, guest displays and a future desktop application.
- Separate editing drafts from the active dashboard; avoid per-operation HTTP requests and live module fetching.
- Retain Co:Efficient's own desk-hardware visual language. osu!lazer is an interaction reference only, not a visual template.
- Prioritize desktop and shared displays; defer Phone Mode.

## 2. Screen structure

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Layout Editor / layout name / draft status     Cancel  Save  Save & exit│
├──────────────────────────────────────────────────────────────────────┤
│ Select Pan Undo Redo Duplicate Delete | Grid Snap | Canvas View Zoom │
├───────────────────────────────────────────────────┬──────────────────┤
│                                                   │ Modules | Layers │
│               Dashboard workspace                 │ Search / library │
│       ┌──────────────────────────────────┐        │                  │
│       │ Clock       Weather              │        ├──────────────────┤
│       │             [selected module]    │        │ Properties       │
│       │ Schedule    Announcements        │        │ Position / size  │
│       └──────────────────────────────────┘        │ Module settings  │
│                                                   │                  │
├───────────────────────────────────────────────────┴──────────────────┤
│ Canvas dimensions · Grid dimensions · Module count · Selection       │
└──────────────────────────────────────────────────────────────────────┘
```

The editor replaces the regular dashboard and Settings chrome. Entry is available from Settings or a dashboard shortcut. The workspace consumes remaining space, with no enclosing settings card. The right sidebar defaults to 320 CSS px, is resizable and collapsible, and has independently scrollable library/layers and inspector sections. Toolbar controls wrap or overflow gracefully on smaller windows. Status bar reports local draft state and selection geometry.

### Visual language

Use the active theme, existing design tokens, Comfortaa and Zen Maru Gothic, Lucide icons, solid panel borders and compact controls with tooltips. Accent colour identifies selected modules, handles and active tools. Avoid excessive rounding, shadows and floating cards. Distinguish the canvas from surrounding panels; emphasize grid lines near selection. Editor chrome must remain readable independently of canvas zoom or grid size.

## 3. Virtual canvas and grid

Three coordinate spaces are independent: saved logical canvas geometry, editor camera (zoom/pan), and actual display viewport. The viewport never determines saved positions or track counts.

| Property | Target |
|---|---|
| Default canvas | 1920 × 1080 logical px |
| Grid origin | Top-left of usable canvas |
| Base unit | 8 logical px |
| Grid size | 8–96 logical px, step 8; default 24 |
| Cell shape | Square |
| Columns and rows | Derived, not manually configured |
| Padding and module spacing | Independent logical-pixel settings |
| Geometry | X, Y, width, height in logical pixels |
| Snap | Enabled by default; toggleable |
| Grid visibility | Editor-only toggle |
| Overlap / out-of-bounds | Prevent invalid placement |
| Rotation | Not supported |

For a canvas W × H, padding p and grid step g, the proposed usable grid counts are floor((W − 2p)/g) and floor((H − 2p)/g). Module spacing is a separate clearance constraint, not an addition to the square grid step. Any remainder is unused edge space. Exact spacing and edge semantics must be confirmed during implementation.

Store geometry independently of grid size. Example: x=240, y=120, width=480, height=240 at grid size 24 corresponds to 10, 5, 20, 10 cells. Changing grid size must not resize or move existing modules. Off-grid geometry remains valid until explicitly snapped or edited. The inspector should support exact logical-pixel values and cell equivalents, including fractional cell values where necessary.

Canvas resolution presets and custom dimensions are distinct from preview viewport and editor zoom. Changing canvas dimensions must not silently discard or rearrange modules; report invalid placements and require resolution before save. Exact migration and resize policy remains to be finalized.

## 4. Cross-screen rendering

Use the actual available dashboard container in CSS pixels, excluding dashboard chrome, rather than physical monitor resolution. Browser zoom, OS scaling, device pixel ratio, fullscreen and window resizing must not mutate persisted geometry or issue layout writes.

For viewport Vw × Vh and canvas W × H, Fit scale = min(Vw/W, Vh/H). Render the whole canvas uniformly at W × scale by H × scale, centered in theme-coloured unused space. Scale module contents consistently with geometry; do not derive typography from the editing grid step. Device pixel ratio is a rendering concern, not a storage coordinate.

| Mode | Behaviour |
|---|---|
| Fit (default) | Uniform scaling; no clipping or distortion |
| Fill (optional) | Independent horizontal and vertical scaling; may distort proportions |
| Actual size (optional) | 100% logical size; scrolling when needed |

For a 1920 × 1080 canvas with a 24 px grid and no padding, the saved grid remains 80 × 45. At 1280 × 720, Fit renders 16 px cells; at 3840 × 2160, 48 px cells. These examples assume the entire viewport is available.

Use one shared layout engine for browser, desktop application and guest/display sessions. Guests remain read-only. A fixed guest/display layout must retain its assigned geometry. Scaling alone cannot guarantee readability on narrow or portrait screens.

Later: support landscape, ultrawide, portrait and other saved layout variants, manual selection and optional closest-aspect-ratio selection. Fall back to the default layout in Fit mode when no suitable variant exists. Variant selection rules and storage are deferred.

## 5. Toolbar and sidebar

Toolbar: Select, Pan, Undo, Redo, Duplicate, Delete, grid size/visibility/padding/spacing, snap toggle, canvas resolution, preview viewport, zoom in/out/actual size/fit and static preview. Preview viewport, zoom, pan and grid visibility are view state only; canvas dimensions, grid size and module geometry are draft layout settings.

Module library: searchable list of Clock, Weather, Schedule, Today & Tomorrow, Trains & Buses, Announcements and Placeholder. Each entry has an icon, name, static thumbnail and sensible default size. Drag onto canvas or click to add at a valid free position. Exact default sizes are not yet specified.

Layers: list placed module instances, select them and locate small or crowded modules. Layers are for selection/organization, not overlapping z-order.

Inspector: no selection shows canvas/grid settings; single selection shows position, dimensions and module-specific settings; multiple selection shows common properties, alignment and distribution. Provide duplicate/delete actions. Later support position locking.

## 6. Workspace interactions

- Select and drag modules; resize from all eight edges/corners using handles that remain usable at different zoom levels.
- Shift-click toggles membership in the selection; drag a selection rectangle for multi-selection.
- Move selected modules together, preserving relative geometry. Alt-drag duplicates selection and immediately moves the copies as one undoable operation. Shift+Alt-drag additionally constrains the movement axis.
- Snap to grid when enabled; later add alignment guides, edge alignment and distribution.
- Validate bounds, minimum module dimensions, spacing and collisions during editing and before saving. Invalid moves must not overwrite the last valid geometry; show feedback. Exact minimum sizes and collision interaction details remain open.
- Right-click context menu: module settings, cut/copy/paste, duplicate, align, distribute, lock position and delete. Advanced actions may arrive in later phases.
- Pan and zoom affect only the camera. Pointer coordinates must be converted back into logical canvas coordinates before snapping or resizing.

### Shortcuts

| Input | Action |
|---|---|
| V | Select tool |
| Space + drag | Pan |
| Ctrl + scroll | Zoom workspace |
| Shift + click | Toggle module in selection |
| Alt + drag | Duplicate and move selection |
| Shift + Alt + drag | Duplicate and move on constrained axis |
| Ctrl + Z / Ctrl + Shift + Z | Undo / redo |
| Ctrl + S | Save |
| Ctrl + D | Duplicate |
| Ctrl + A | Select all modules |
| Ctrl + X / C / V | Cut / copy / paste |
| Arrow keys | Move one grid step |
| Shift + arrow keys | Move multiple steps |
| Delete | Delete selection |
| Esc | Cancel current operation or deselect |
| F | Fit workspace |

Scope shortcuts to the editor; preserve normal text input behaviour and browser accessibility. Browser/OS interception of some shortcuts (including Alt-drag) requires testing and equivalent visible controls.

## 7. Static module representations

Never mount the live dashboard module components inside the editor. Use dedicated lightweight representations with icon, name, cell equivalents and logical-pixel dimensions. Optional preview renders static realistic sample data, without network calls or live timers. Module settings are edited against the draft. No weather/timetable fetches, polling, live clock timers or module lifecycle side effects should originate from these representations.

## 8. Draft lifecycle and persistence

1. Enter editor: copy the active layout into an independent local draft and retain its version.
2. Add, move, resize, delete, configure and undo/redo locally. Do not mutate active dashboard state or publish intermediate changes.
3. Save: validate the complete draft and persist it in one atomic layout update; remain in editor. Save & exit performs the same operation then returns to dashboard.
4. Cancel: discard changes after confirmation when dirty. Closing with unsaved changes offers save/discard/continue where supported; browser unload may only allow a native warning.
5. Failed save: retain draft, show error and allow retry. Concurrent changes must not be silently overwritten; use the existing layout version guard and offer conflict recovery.

A clean exit requires no write. Successful saves update active state and resource sync version only after persistence. Other display sessions must never receive unfinished edits. Background application requests unrelated to editing are outside the zero-layout-write guarantee. Undo/redo is local; a drag or resize gesture is one history operation. Save establishes a new clean baseline.

## 9. Existing contract and migration

The uploaded main snapshot's `LAYOUT_SPEC.md` documents row-major `cellIndex`, `columns`, `rows`, cell-based `w/h` and home coordinates `hc/hr`, with reflow. `API.md` documents separate layout and module mutation endpoints. `DATA_MODEL.md` documents one active layout per user/network/device and a version guard. These are current documented contracts, not the new design.

The target requires a versioned geometry format with canvas dimensions, grid size, padding, spacing, module IDs/types/settings and logical-pixel rectangles, plus an atomic whole-layout save operation. Exact endpoint, JSON field names, schema version, validation limits and migration algorithm are implementation decisions. Preserve existing layouts, IDs, settings, ownership and guest/display assignments; do not silently replace user data. Convert legacy geometry using its original grid/rendering semantics and test migration before enabling the new editor. The Weather page's independent layout is outside this scope. Update `LAYOUT_SPEC.md`, `API.md`, `DATA_MODEL.md`, `HANDOFF.md`, `UI_Overhaul.md` and `BACKLOG.md` when contracts change. Existing design tokens tied to grid cell size need review so changing snap precision does not change module appearance.

## 10. Implementation phases

1. **Foundation:** virtual canvas and shared scaling engine, full-screen shell, grid, camera, static representations, drag/resize, local draft, atomic save/cancel, legacy compatibility.
2. **Editing tools:** inspector, layers, history, keyboard shortcuts, context menus, duplication and multi-selection.
3. **Advanced:** alignment/distribution, locking, static sample preview, display presets/variants and saved-layout library.

## 11. Acceptance criteria

- Same saved geometry at 1280×720, 1366×768, 1920×1080, 2560×1440, ultrawide, portrait and windowed viewports; Fit never clips the canvas.
- Browser zoom, fullscreen, header changes and sidebar resizing do not mutate saved layout. Editor zoom/pan do not alter geometry.
- Grid changes preserve existing rectangles. Drag/resize respects bounds and collision rules, including multi-selection and duplicate gestures.
- Network inspection confirms zero layout mutation requests during editing and no live module requests from placeholders; one atomic write per changed save, none on discard.
- Failed saves and version conflicts retain the draft; guests cannot write; other sessions observe only committed layouts.
- Existing layouts migrate without losing module IDs, settings or assignments; keyboard and mouse controls work with text inputs and browser shortcuts.
- Theme and typography remain consistent; small-screen readability limitations are documented rather than hidden by automatic reflow.

## 12. Open implementation decisions

Exact spacing/padding semantics, minimum module sizes, default module dimensions, canvas resize handling, migration mapping, atomic API schema, history limits, conflict UI, optional draft recovery, variant matching and accessibility testing remain to be specified. No code changes or runtime verification are implied by this document.
