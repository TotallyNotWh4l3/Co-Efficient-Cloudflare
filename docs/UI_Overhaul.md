# Co:Efficient UI overhaul

Dec 14, 2026 · @Whale

## Design direction

Co:Efficient gets a "desk hardware" look that is memorable and useful without being grand. All devices share it, and each has its own layout. Mockup: docs/UI_Overhaul_Mockup.html

- Flat physical panels with solid borders and no glow
- Large monospaced readouts for time and countdowns
- Black and white base with one accent, rust by default
- Controls that read as switches and keys
- Accent colour marks what is current or urgent

Type is Space Grotesk for text and JetBrains Mono for readouts and labels. A Japanese face still needs choosing.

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

1. Colour, type and spacing tokens, plus the six themes
2. Shared controls: buttons, inputs, switches, dialogs
3. Settings sidebar and page regrouping
4. Module restyle
5. Shared screen and PC layouts
6. Phone layout
7. In-dashboard layout editor

## Open questions

- [ ] Is Aluminium the default theme?
- [ ] Does the phone use a bottom bar with Today, Schedule and Settings?
- [ ] Which Japanese typeface pairs with Space Grotesk?
- [ ] Do custom user themes stay alongside the six presets?
- [ ] Should the handoff doc's overhaul pause (decision 26) be lifted?
