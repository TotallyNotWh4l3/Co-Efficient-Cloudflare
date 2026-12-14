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

## Step 2 follow-up (untested)

- Gallery cancelled by owner; no gallery page is planned.
- Shared text controls and conventional schedule/announcement action buttons migrated in non-weather screens; account and simple schedule/announcement fields use FormField.
- Module settings native selects and batch/guest/display checkboxes migrated. Schedule event form uses Drawer.
- AnimatedNumber added as an original lightweight helper; readout adoption, display motion setting, remaining specialized controls, overlays and tooltip/popover migration are still open.

## Settings shell (step 3.1, untested)

- Large centered modal using shared Dialog; independent sidebar and content scrolling. Existing Interface and Account pages remain in Basic until step 3.2. Advanced and About are grouped without changing permissions.
- Future option: per-user Settings presentation (centered modal or side panel), sharing navigation and page content. Not implemented now.

## UI overhaul 3.2 — nested settings navigation (untested)

Large modal retained. Basic: General (Language, Locations, Account), Appearance (Themes). Advanced: Dashboard (Grid and layout, Modules), Network (Networks, Users), Access and devices (Displays, Guest access), Data management (Transit). About stays at the bottom. Role filtering remains per leaf; empty branches are hidden. Expansion and selection are remembered in memory until reload. Theme subpages and layout presets are deferred; no placeholder pages. Existing page content is retained except Interface is split into three sections. No gallery.


### Step 3.3 — General and Appearance (written, untested)

- Shared Select: fixed-position popup inside dialogs, explicit disabled N/A item for empty lists, guarded selection callback. Outside dialogs it remains portalled.
- Appearance: selectable theme preview cards grouped by preset/classic/custom; existing theme permissions retained. Language and Locations retain shared controls with distinct page icons; account form spacing refined.
- No gallery. Runtime verification pending, including nested dialog dropdowns.


## Settings compactness refinement (December 14, 2026, untested)

Use available horizontal space for related settings, merge redundant sections, keep actions content-sized, and stack columns when the content area is narrow. Account combines profile and icon in one section, with separate save/upload actions; new and confirmation password fields share a row. Apply this principle to subsequent settings pages.


## Settings navigation refinement (December 14, 2026, untested)

General now contains Language and Theme, Locations, and Account. Language is shown first on the combined page, followed by the existing theme cards and management actions. The separate Appearance branch and Themes leaf are removed. This supersedes the earlier navigation proposal; permissions and theme behavior are unchanged.


## Step 3.4 — Dashboard settings compact layout (written, untested)

Grid and layout places its live grid preview beside the four sliders when space permits. Modules places the add-size fields beside the module choices, using shared Button controls, and keeps the interactive position preview full width. Both layouts wrap in narrow content areas. Existing navigation leaves and permissions remain unchanged. Add dimensions are bounded by the current grid. No in-dashboard editor or layout presets added.


## Step 3.5 — Compact management settings (written, untested)

Network creation, display pairing, guest creation and user management forms use responsive field columns and content-sized submit actions. Sub-network and batch-user choices wrap into columns. Guest QR results place the link, warning and actions alongside the code where width permits. Transit file selection and upload share a row. Existing navigation leaves, role checks, handlers and API behavior are retained. No gallery; no runtime verification performed.


### Network setup and control sizing (December 14, 2026, untested)

Shared single-line controls use `--control-height` (2.25rem). Network setup supports a new top-level network with up to ten children, or one child of an existing parent, with separate existing-user selections and one role per destination. `POST /api/networks/setup` writes the setup in one D1 batch; maximum 50 distinct users and 100 assignments. Parent roles still take precedence. Moderators may only create children of managed parents and attach existing parent members. Network list branches collapse. No schema migration.

## Network setup refinement (December 14, 2026, untested)

Equal-width creation mode segments, inline secondary add-sub-network action, single primary footer action, and per-user per-destination membership roles. The setup endpoint accepts memberships as `{ id, role }` entries and retains legacy bulk payload support. Parent membership precedence is unchanged.

## Step 3.6 — Settings consistency and cleanup (written, untested)

- Settings sidebar uses the shared control height, compact group spacing and wrapping labels; narrow content uses smaller padding. Shared section spacing and borders use tokens. Close button is square. About uses a compact technology grid, a content-sized reset action and the Cloudflare stack instead of legacy AWS/Express labels.
- Step 3 implementation pass complete; runtime acceptance remains pending. Before deployment verify populated/empty/nested-dialog Select, both network setup modes, per-user memberships, parent inheritance, role restrictions, failed setup rollback, account and dashboard settings, and both languages. No gallery, phone overhaul or Weather Lab changes. Remaining Step 2 migrations and display motion preference are not claimed complete.
- Deploy frontend and Worker together using `npm run deploy` from `workers/` (builds frontend then runs Wrangler). No new schema migration in these settings deliveries.


### Settings visual hotfix (December 14, 2026, untested)
Theme cards opt out of fixed shared button height. Solid accent controls use derived `--color-on-accent` foreground tokens for normal, hover and active states, including scoped theme previews. Weather Lab remains untouched.

## Global theme preference (December 14, 2026, untested)

Supersedes the per-network theme selection decision. `user_settings.data.preferences.appearance.preferredTheme` stores the global choice; `currentTheme` is the effective visible theme returned by GET. Built-ins use canonical IDs, custom themes retain their IDs. Missing or inaccessible themes temporarily fall back to Aluminium without replacing the preference. Explicit selection replaces it. Legacy accounts use the most recently updated surviving per-network theme row until their next settings save (row timestamps may also reflect location changes). Location and theme visibility remain network-scoped. No schema migration.
