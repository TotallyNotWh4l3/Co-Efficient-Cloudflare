# Dashboard grid and editor progress

Updated December 17, 2026. Baseline `develop`: `c6a0d4066a18849b1b6e87175910c9f57efb6a3a` (`feat: polish editor sidebar and toolbar controls #2`).

## Current committed editor

Phases 1–6 and interaction polish 8A are complete according to the project handoff and user-reported local checks. The editor is a dedicated full-screen workspace entered from Settings. It uses static module representations rather than mounting live modules. Local draft editing is distinct from the legacy live dashboard; server resource persistence is not yet integrated.

- Logical virtual canvas (default 1920×1080), independent snap grid (8–96 logical px, step 8, default 24), zoom/pan and Fit view.
- Selection, multi-selection, drag and eight-handle resize, bounds and collision validation, undo/redo, duplicate and keyboard controls.
- Shift-click toggles selection. Alt held before dragging duplicates; Alt pressed during an existing drag locks the dominant movement axis relative to the original position; releasing Alt resumes free movement. No special Shift+Alt gesture.
- Invalid ghost previews preserve valid geometry; duplicates commit only on valid release. Alignment/axis guides and reduced-motion-aware animations. Browser Alt-menu and module flash fixes.
- Resizable/collapsible right sidebar, responsive toolbar and sticky sidebar toggle.
- Local checkpoints are isolated by user/network/dashboard; dirty baseline, source fingerprint and unload warning protect drafts. These are not server persistence.

## Phase 7 — Resource persistence

See [Phase 7 layout resources](PHASE7_LAYOUT_RESOURCES.md) for confirmed design, draft backend contracts, migration decisions and outstanding integration risks. This supersedes the earlier proposed immediate-save editor workflow.

The backend integration ZIP is a separate draft, not part of the verified develop baseline. New Layout settings, theme visibility controls, resource editor persistence, live rendering and translations remain pending. Do not apply migrations before coordinated cutover.

## Verification

Earlier editor checks were reported successful by the user; no fresh browser tests, migration execution or API runtime tests were performed for this documentation update. Comprehensive testing is deferred until the integrated code is ready. Deployment and post-deployment backend/D1/R2 verification follow.
