# Dashboard grid and editor progress

Updated December 14, 2026.

## Current workflow

1. Open **Settings → Dashboard**.
2. **Pick a layout** shows an empty saved-layout list. There are no presets or saved layouts to choose from yet.
3. Select **Edit layout**. Settings closes and the dashboard opens in edit mode.
4. Use the toolbar above the canvas and the module controls on the right. The canvas sits toward the bottom left on wide screens. On narrow screens, module controls stack below the canvas.
5. Select **Done** to return to the live dashboard. Module changes save as they are made.

The editor renders static placeholders with module names and spans. Live modules are unmounted during editing. The placement preview supports moving, resizing, removing, and opening the settings of existing modules. The right panel provides module types and size inputs for adding modules.

## Fixed-size grid

- The base unit is 8 px. A cell set to 1 × 1 is 8 px per side, 2 × 2 is 16 px, and 4 × 4 is 32 px.
- The **Cell size** slider runs from 8 px to 96 px in 8 px steps. The settings preview updates while dragging and the value saves when the drag finishes.
- The live dashboard fits fixed-size square cells into the available space. Spacing and outer padding are separate settings.
- Changing cell size preserves each module’s stored cell position and span.
- The editing canvas scales the placement preview. The live dashboard’s visible track count follows the viewport, while placement uses the stored row and column bounds.

## Defaults and storage

- New dashboards start empty. Add **Placeholder** from the editor to try placement without running a live module.
- Confirming **Reset to Defaults** clears the current dashboard’s modules, restores the default grid settings, and resets the existing user preferences and module defaults.
- The dashboard API stores the cell-size multiplier as `layout.gridSize`. Older layouts without a value use 1. Stored `columns`, `rows`, and row-major `cellIndex` still govern placement.
- The Settings-only entry point supersedes the older proposal for an edit button on the dashboard. Weather Lab remains separate and served as a reference for the editing interactions.

## Remaining work

- Implement the saved-layout list and the ability to save and switch layouts.
- Verify the Settings-to-editor transition, placeholder rendering, module add/move/resize/remove, narrow-screen behavior, and persistence after reload.

No tests or browser verification were run for this work.
