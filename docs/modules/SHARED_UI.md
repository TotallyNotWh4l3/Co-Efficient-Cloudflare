# Shared UI inventory

[Specification](../MODULE_OVERHAUL_SPEC.md) · [Settings gallery](../settings-gallery.html)

## Component ownership

| Area | Retain or extend | Add or consolidate |
|---|---|---|
| `common/ui` inputs | Button, TextInput, Select, Checkbox, Switch, Slider, SegmentedControl, DatePicker, TimePicker, ListFilter, FormField | IconButton, RadioGroup, NumberInput, MultiSelect, ColorPicker |
| Overlays and feedback | Dialog, ConfirmDialog, Drawer, Menu, Tooltip, Notice, Toaster and existing DialogManager | EmptyState, ErrorState, Badge, Spinner and loading skeleton |
| `common/ModuleHost` | ModuleRenderer, ModuleFrame, CollapsibleHeader and collapse hook | Consolidate shell, header, state, paging and transitions |
| `common/Mini` | Shared structural rules | Static shapes from the [Mini contract](RESPONSIVE_LAYOUT.md#mini-contract) |
| Settings feature | Existing sections and rows where appropriate | SettingsField, inheritance action, actions row, DesignPicker, layout preview |
| Editor | StaticModule interaction wrapper and existing gestures | Schema-driven inspector and Mini content |

Keep Ark UI, Lucide React and existing Radix menus. Integrate Meteocons and react-color-palette when the relevant consumer lands. Preserve asset attribution and verify licensing at import. Use static sample data for previews only where the design needs sample content.

## Control contracts

Use `value/onValueChange` for value inputs, `checked/onCheckedChange` for switches and checkboxes, `onClick` for actions and `open/onOpenChange` where dialogs are controlled. Keep adapters for existing onChange and onClose consumers. Pass actual values. Support applicable IDs, labels, size, disabled state, hints, required state and linked validation errors.

- Use primary, secondary, ghost, outline, danger and dangerGhost buttons. IconButton requires a localized accessible name and tooltip. Loading blocks duplicate activation.
- Use Switch for binary preferences, Checkbox for independent choices, radio groups for background and direction, segmented controls for time format, Select for modes and DesignPicker for visual variants.
- Center radio indicators and support arrow keys. Use searchable source selection, checkbox multi-selection with counts and localized empty states. Check popup layering inside nested dialogs.
- Sliders show units, current value and keyboard steps. Distinguish continuous preview from commit. NumberInput supports precise geometry, bounds, increments and units. Use dedicated date, time and color controls.
- Reserve a fixed action column for Inherited, Restore and Use default. No layout shift on change. Keep Apply and Discard stable. Honor ownership and validation before enabling Apply.
- Show the actual layout canvas as proportional boxes with translucent module icons. Highlight a chosen instance or all applicable instances for defaults. Make tiles accessible by keyboard and name. No Micro rendering in initial production.

## Tokens and accessibility

| Token family | Starting values |
|---|---|
| Control heights | sm 26, md 32, lg 38px for desktop |
| Spacing | 4, 8, 12, 16, 20, 24, 32px |
| Radius | 3, 5, 8, 12, 16px and full |
| Motion | 100, 180, 250ms. Respect reduced motion. |
| Dialog maximum widths | xs 320, sm 420, md 560, lg 760, xl 1000px. Constrain to viewport. |

Preserve the standalone fullscreen editor. Dialogs need focus restoration, keyboard dismissal when safe, busy and dirty guards, scrollable bodies, stable footers and correctly ordered child pickers and confirmations.

Keep tokens for background, surface, elevated surface, border, foreground levels, accent, on-accent and statuses. Pair coral/red highs and southbound arrows with blue/cyan lows and northbound arrows. Use direction shapes and labels alongside color. Apply weather-local foregrounds to units, tabs, selected days, icons and controls. Scope settings styles away from module content.

Separate interface, numeric readout and monospace fonts. Support tabular digits, English and Japanese fallback glyphs, long translations, keyboard focus, high contrast and reduced motion. Review Aluminium, dark, custom light/dark and dynamic Weather backgrounds. Preserve theme IDs and compatibility aliases.

## Implemented Phase 1 refinements

- The theme color field uses the shared compact palette backed by
  `react-color-palette` 7.3.1 ([upstream](https://github.com/Wondermarin/react-color-palette),
  MIT). Keep the existing localized HEX/RGB inputs and independent alpha
  slider; the palette emits opaque RGB values and does not save theme data.
- ListFilter retains search, filtering, count and ordering logic. The
  direction icon toggles ascending and descending order.
- StateMessage exports EmptyState, ErrorState, LoadingState, Badge and
  Skeleton. Consumers supply localized text; layout settings uses the shared
  loading and error states. The host can adopt the remaining primitives in Phase 2.
- Shared menus, tooltips and palette popovers use ControlPopup to remain within
  the active dialog focus boundary when nested.

DesignPicker, SettingsField inheritance behavior, layout target previews and
module-specific appearance are still scheduled for their consuming phases.

## Delivery order

Start with token aliases, typography and icons. Then cover buttons and fields, choice controls, precise inputs, overlays, specialist pickers and feedback. Complete feature-dependent settings controls, Mini primitives and host integration as their consuming phases land. Migrate existing consumers incrementally.
