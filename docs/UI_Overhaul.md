# Co:Efficient UI overhaul

Dec 14, 2026 · @Whale

## Design direction

Co:Efficient gets a "desk hardware" look that is memorable and useful without being grand. All devices share it, and each has its own layout. Mockup: docs/UI_Overhaul_Mockup.html

- Flat physical panels with solid borders and no glow
- Large readouts for time and countdowns, with tabular figures
- Black and white base with one accent, rust by default
- Controls that read as switches and keys
- Accent colour marks what is current or urgent

Type is Comfortaa for Latin text and readouts, with Zen Maru Gothic as the fallback for Japanese, for now, until the modules are overhauled.

## Themes

Six presets ship, two per group, with Aluminium proposed as the default.

| Theme | Group | Background | Panel | Text | Accent |
| --- | --- | --- | --- | --- | --- |
| Paper | Light | #ECEEF0 | #FFFFFF | #111315 | #1D4ED8 |
| Sage | Light | #DFE5DA | #F7F9F4 | #1B2118 | #2F6B2F |
| Aluminium | Neutral | #D9D7D0 | #F4F3EE | #171715 | #A83A08 |
| Concrete | Neutral | #A9ABAE | #D6D7D9 | #141516 | #8A2F05 |
| Graphite | Dark | #0F0F0E | #232320 | #F4F3EE | #FF8A3D |
| Midnight | Dark | #0B1220 | #172238 | #EEF2FA | #FFC247 |

## Devices

Each device gets its own layout because screen size, use frequency and use case differ.

| Device | Use | Layout priority |
| --- | --- | --- |
| Shared screen | Glanced at all day | Huge type, no scrolling, almost no controls |
| PC | Setup and management | Denser, with full editing |
| Phone | Quick checks | One column, current class first, bottom bar (proposed) |

## Settings structure

The sidebar shows a few basic pages first, then an Advanced group. People see only the pages their role allows.

| Group | Page | Contents |
| --- | --- | --- |
| Basic | General | Language, location, account |
| Basic | Appearance | Theme, layout preset |
| Advanced | Modules | Module on/off, size, per-module options |
| Advanced | Grid and layout | Columns, rows, gap, padding |
| Advanced | Timetables | Upload and delete |
| Advanced | Display screens | Pair and revoke |
| Advanced | Guest access | QR sessions |
| Advanced | Networks | Networks and sub-networks |
| Advanced | Users | Add, batch add, roles |
| Bottom | About | Version, reset |

## Build order

This is a proposed order, so each step can be tested before the next.

1. Colour, type and spacing tokens, plus the six themes (written December 14, 2026, untested)
2. Shared controls: buttons, inputs, switches, dialogs
3. Settings sidebar and page regrouping
4. Module restyle
5. Shared screen and PC layouts
6. Phone layout
7. In-dashboard layout editor

## Components

One component set, one design. Shared controls are built on Ark UI, styled with plain CSS and the theme tokens, and live in `frontend/src/common/ui/`. Screens and modules import from there only. React Bits effects live in `frontend/src/common/fx/`. (Decisions 32 to 34 in `HANDOFF.md`.)

Rules:

- One component per job. A new control replaces the old one everywhere in the same delivery, and the old one is deleted.
- Every control has the same states: hover, focus, active, disabled, invalid, loading. Colours, radius, border and motion come from tokens only.
- Every CSS file has a `prefers-reduced-motion` block. Actions animate quietly (120 to 320 ms, fade and a few pixels).
- Shared screens and display sessions get only light effects (animated numbers and text, small transitions). Canvas, WebGL and background effects are for PC and the login page only. An Administrator can set a display session to "motion off".
- A component gallery page (`frontend/gallery.html`) shows every control in all six themes, so the look can be checked by eye.

### Migration list

Each row is one job. The new control comes first, then every use of the old one is switched, then the old one is deleted. Status is updated as deliveries land.

| Job | New (in `common/ui/`) | Old, to delete | Status |
| --- | --- | --- | --- |
| Button | Button (primary, secondary, danger, loading) | `Settings.Button`, ad hoc buttons | `Settings.Button` replaced December 14, 2026, untested; ad hoc buttons remain |
| Text input, text area | TextInput, TextArea inside FormField | `Settings.TextInput`, plain inputs | `Settings.TextInput` replaced December 14, 2026, untested; plain inputs remain |
| Form field | FormField (label, required, error, hint) | per-page label markup | written December 14, 2026, untested; `TextInput` and `TextArea` read it; pages not switched yet |
| Select | Select (Ark) | `Settings.Select`, native selects | `Settings.Select` replaced December 14, 2026, untested; native selects remain |
| Switch | Switch (Ark) | `Settings.Switch` | `Settings.Switch` replaced (it had no users) and deleted December 14, 2026, untested |
| Slider | Slider (Ark) | `Settings.Slider` | written December 14, 2026, untested |
| Segmented control | SegmentedControl (Ark) | `Settings.Segmented` | written December 14, 2026, untested |
| Checkbox | Checkbox (Ark) | `common/Checkbox` | written December 14, 2026, untested |
| Dialog and drawer | Dialog, Drawer (Ark) with dirty and busy states | `common/Dialog/*`, `shared/dialog` | Dialog replaced December 14, 2026, untested; theme and location editors ask before discarding (Escape or click outside); Drawer and hand-written modals remain |
| Confirm dialog | ConfirmDialog on Dialog | `modules/settings/ConfirmDialog` | replaced and deleted December 14, 2026, untested |
| Menu | Menu (Ark) | Radix `react-dropdown-menu` | written December 14, 2026, untested; Radix stays only for the set-aside Weather Lab (`WeatherEditControls`) |
| Date and time pickers | DatePicker (Ark date picker), TimePicker (Ark popover) | `common/DatePicker/*`, `common/Pickers/*` | replaced and deleted December 14, 2026, untested; the schedule event form is the only user |
| Tooltip, popover | Tooltip, Popover (Ark) | hand-written popovers | Tooltip added December 14, 2026 on settings and schedule icon buttons, untested; other `title` hints and popovers remain |
| Toast | Toast store and Toaster (`toast.js`, `Toaster`) | per-page messages | written December 14, 2026, untested; password-set message in Settings > Users switched, other per-page messages remain |
| Notice | Notice | per-page result messages | written December 14, 2026, untested; settings and admin pages switched, module empty states and the network menu keep their own |
| Readout numbers | AnimatedNumber (`common/fx/`) | plain text readouts | not started |

Set aside for now: the Weather Lab page (`wxp`). It keeps its own controls and styles until it is picked up again, so it is not part of this list (decision 35).

Hooks and helpers that come along: `useSubmitLock`, `useRetryAfter`, and the shared enter animation.

## Decisions (December 14, 2026)

- Aluminium is the default theme. Defaults are fixed in JSON (`shared/constants/defaults/appDefaults.json`, `defaultDashboard.js`), not editable for now. A new user, guest or display screen falls back to them.
- Typeface: Comfortaa, with Zen Maru Gothic for Japanese glyphs, for now. Each module is overhauled after the other UI is done.
- PC and shared screens first, then phone. Phone navigation is decided after that.
- Custom user themes stay, in their own section after the presets.
- Guest sessions: Moderators and Administrators pick or build the layout (from a set, from zero, or based on a layout); guests can change the theme on their own device.
- The overhaul pause (decision 26) is lifted, except for the phone.
- The Weather Lab page is set aside (bug fixes only).
- Components: Ark UI for controls and React Bits for effects, as one set with one design (see Components above). Step 2 is one zip, with Prettier and ESLint added.
- Email login and MFA are on hold. Moderators do not see users' private themes and locations.

## Open questions

- [ ] Phone navigation: stack or bottom bar (after the PC layouts)
- [ ] The layout library for guest sessions (shipped presets plus saved layouts): its format belongs to the layout JSON spec (WS0)
