# Co:Efficient module overhaul

**December 22, 2026 · Cloudflare edition · Desktop and shared screens**

Decisions 1–8 are approved. The three prototypes are available for design review. Production implementation of the overhaul is pending. Baseline [develop at c8a50f1](https://github.com/TotallyNotWh4l3/Co-Efficient-Cloudflare/tree/c8a50f1980e79f94ca193f7e5400d0e1de54e842).

**Start here** — [Implementation checklist](modules/IMPLEMENTATION_PLAN.md) · [Project handoff](HANDOFF.md) · [UI direction](UI_Overhaul.md)

## Decisions

| Section | Decision | Detailed specification |
|---|---|---|
| 1 | Register each module once and keep its behavior local. | [Architecture](modules/ARCHITECTURE.md) |
| 2 | Resolve settings per field across four layers. | [Configuration](modules/CONFIGURATION.md) |
| 3 | Keep private layouts portable and instance overrides network-specific. | [Layout behavior](modules/CONFIGURATION.md#layout-behavior) |
| 4 | Full and Mini share structural rules and logical dimensions. | [Responsive layout](modules/RESPONSIVE_LAYOUT.md) |
| 5 | Adapt content first, then paginate with shared controls. | [Pagination](modules/PAGINATION.md) |
| 6 | Share data by authorized query identity with TanStack Query. | [Data management](modules/DATA_MANAGEMENT.md) |
| 7 | Extend the existing UI library and theme tokens. | [Shared UI](modules/SHARED_UI.md) |
| 8 | Normalize on read and persist only on intentional saves. | [Migration](modules/MIGRATION.md) |

## Visual references

| Reference | Use for | Production boundary |
|---|---|---|
| [Module gallery](gallery.html) | Variants, theme behavior, constrained sizes, overflow and dialogs | Preserve real service behavior, permissions and localization. |
| [Settings gallery](settings-gallery.html) | Input selection, Apply, restore and instance targeting | Use real layout rectangles and authorized metadata. Omit the deferred Micro mode. |
| [Mini gallery](mini-gallery.html) | Side-by-side resizing and placeholder proportions | Geometry extraction is prototype-only. Mini must render without mounting Full. |

Headerless is the primary appearance. Keep visible and collapsed headers usable. Support multiple instances, independent display modes, English and Japanese UI, and unmodified user-entered text. The December 17 dashboard and Weather screenshots document previous functionality. Use the galleries for updated visuals.

## Module scope

| Persisted type | Functional choices | Design references |
|---|---|---|
| `clock` | 12/24-hour time, seconds and date | Centered, Split, Analog dial |
| `weather` | Combined, Current, Forecast with chart controls | Atmosphere, Instrument, Briefing |
| `transit` | Board, Line with horizontal or vertical orientation | Timetable, Next departure, Departure tickets |
| `schedule` | Month, Week, Upcoming Events | Calendar grid, Day cards, Activity calendar and applicable upcoming variants |
| `announcement` | Recent or extended feed | Notice feed, Bulletin cards, Spotlight |
| `placeholder` | Existing utility | Keep geometry and editor support |

Map `todaySchedule` to Upcoming Events with a two-day horizon. Keep singular `announcement` in storage. Preserve older settings and data references through compatibility adapters. Tasks, Micro, Phone Mode and persistent offline caching are deferred.

## Decision boundaries

The responsibilities and behavior in these specifications are approved. Example breakpoints, filenames, styling measurements and refresh timings are starting values to validate. Record measured changes in the relevant specification and check off implementation only after verification. The baseline is a source review, not a deployment claim.
