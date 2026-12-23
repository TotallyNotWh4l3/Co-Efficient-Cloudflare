# Co:Efficient — Current project handoff

Documentation consolidated December 16, 2026, from the December 14 snapshot. Written features are not necessarily runtime-tested.

## Shared context

- Active repository: `Co-Efficient-Cloudflare`; the AWS repository remains unchanged.
- School dashboard for PC and shared displays, with English and Japanese UI.
- React 19, Vite, Ark UI, Lucide; Cloudflare Workers (Hono), D1, optional R2 icons, JWT authentication and polling.
- Use shared CSS tokens, unit-based module sizing and shared controls. Never commit secrets.
- Deliver changed files with repository-relative paths.

## Module handoff · December 23, 2026

**Continue with Phase 6, Schedule and Upcoming Events.** Read [progress and patch order](PROGRESS.md) before editing. The December 23 check of `develop` showed the Phase 2 registry. Clock, Weather and Transit were delivered separately. Check for newer commits and recover missing patches before changing shared files. Delivery alone does not confirm local testing or integration.

Use the [approved specification](MODULE_OVERHAUL_SPEC.md), [Phase 6 checklist](modules/IMPLEMENTATION_PLAN.md#6-schedule-and-upcoming-events) and [pagination rules](modules/PAGINATION.md). Decisions 1–8 stand. The HTML galleries are visual references. This section supersedes older module priorities below.

1. Inspect the current Schedule and Today & Tomorrow registrations, event data hooks, forms and permission checks. Keep `schedule` and `todaySchedule` identities, saved instance IDs and independent defaults and overrides.
2. Implement month, week and upcoming views with Grid, Cards and Activity designs. Preserve date ranges, filters, week orientation, event details and creation dialogs. Keep period navigation independent of pagination.
3. Share responsive layout logic between the live renderer and the static Mini. Mini should adapt its structure to the dimensions without fetching data or showing real values. Preserve editor gestures, recovery, shared controls and English/Japanese labels.
4. Supply checks for midnight rollover, week orientation, period versus page changes and legacy layout round trips. Leave the CSS cleanup and Micro components for later.

The owner runs tests, commits and pushes. Provide a uniquely named changed-files ZIP, repository-relative path list, PowerShell extraction command with `-Force`, and suggested test commands. Do not commit, push or deploy.

## Documentation map

- [UI specification](UI_Overhaul.md), [design tokens](DESIGN_TOKENS.md)
- [API](API.md), [data model](DATA_MODEL.md), [layout contract](LAYOUT_SPEC.md)
- [Dashboard editor progress](DASHBOARD_EDITOR_PROGRESS.md), [remaining work](BACKLOG.md)
- [Transit format](transit/README.md), [historical notes](CHANGELOG.md)

## Decisions made

1. **Networks.** Multiple groups (e.g. School-A, School-B), at most about 50 users total. Schedules, announcements, themes, locations and weather settings are all per-network, so one group never sees another's data or exact coordinates. Network membership is managed by an Administrator, or by a Moderator within their own network.
2. **Multi-network users.** A user can belong to several networks and switch between them.
3. **Polling replaces SSE** (most or all of it).
4. **Grid.** A free-form cell grid: modules sit at any x/y with any width and height, instead of fixed column/row counts.
5. **Layouts.** Selectable presets plus user-made layouts, for both desktop and phone. On PC, a user can also choose and edit their phone layout.
6. **Dashboard editing.** Enter through Settings → Dashboard → Edit layout. Live modules are replaced with static placeholders during editing. Weather Lab remains separate for now.
7. **Phone Mode.** A separate layout, usability and use case, not a squeezed desktop grid.
8. **AI timetable generator (on hold, December 13, 2026; no longer a workstream, see "On hold").** Google AI API key, managed by the owner and kept server-side only. Input: station address, name and line. Output: transit timetable JSON (and animation display data).
9. **Database overhaul and user profile.** The database is redesigned as part of this work. Besides the username, each user has a Display Name, a User Icon and their own user settings.
10. **Roles.** There are five roles, from most to least powerful: Administrator, Moderator, Manager, User and Guest. An Administrator can do anything, in every network, including creating networks. A Moderator is like an Administrator but only inside their own network: they can add users to that network and change roles there, and cannot access any other network. A manager can add locations and themes usable across their network, and manage other people's schedules and announcements. A user can add their own themes and locations, visible only to that user (other users and managers cannot see or create them; Administrators can see them). A Guest is read-only, for kiosk displays and for visitors to the school.
11. **Two apps.** The AWS app is kept as it is for now. A separate Cloudflare app goes in a new repo, Co-Efficient-Cloudflare, built first as a usable port of the current features (WS8), with the overhaul applied on top afterwards.
12. **Cloudflare stack and password hashing.** Frontend as static assets, one Worker (Hono) as the backend, D1 as the database, a scheduled Worker for the weather refresh, R2 optional for icons, polling sync instead of SSE, and secrets kept as Worker secrets. Passwords use PBKDF2-HMAC-SHA256 with 100,000 iterations (the Workers Web Crypto maximum), a random per-user salt and a secret pepper, stored as `pbkdf2$sha256$100000$<salt>$<hash>` and compared in constant time.
13. **User settings and icon.** Display name, language and preferred theme are global; location is remembered per network. Icons use R2. See decision 38.
14. **Cloudflare only.** Co-Efficient-Cloudflare runs on Cloudflare only. The AWS app is not touched for now, and the overhaul is built in the Cloudflare repo.
15. **Guest sessions.** An Administrator or Moderator creates a guest session with a QR code. Scanning it opens the login page, which recognizes it as a guest login and gives temporary, completely read-only access (a device token of sorts). Each session sets what guests can see (including layout) and do, e.g. a 24/7 session anyone can use and a richer open-campus session.
16. **Sub-networks.** A network can have sub-networks (classes, departments, teams), so naming stays generic. A parent-network Moderator can read sub-network content and create sub-networks. Guest sessions can include a sub-network only when deliberately selected, never in the 24/7 session. Parent-network emergency notices override sub-network layouts. (In a school, teachers get the Moderator role on the whole school for now.)
17. **Admin dashboard.** A separate, non-customizable admin page showing health, users and activity/logs.
18. **Display sessions.** The organization's own screens use a separate, read-only, revocable display session, paired once by an Administrator or Moderator. Unlike guest sessions, it can include internal items.
19. **Moderator powers and seniority.** Moderators can create accounts and appoint other Moderators. They cannot edit Administrators or grant a role above their own. Among Moderators, whoever got the role first ranks higher.
20. **Sub-network members read the parent as read-only (Guest).** (Recorded December 11, 2026.) A member of a sub-network can read the parent network but with the Guest role, not User, so they cannot write there. `workers/src/lib/access.js` now does this.
21. **Polling contract.** (Recorded December 11, 2026.) Clients poll `GET /api/sync` with `If-None-Match` instead of sending `?since=...`; per-resource counters say which resources to refetch, and a sub-network also gets its parent's counters.
22. **Weather refresh.** (Recorded December 11, 2026.) Weather has no sync counter; clients refetch `GET /api/weather` shortly after each 15-minute slot. A cron trigger refreshes up to 5 already-cached locations per run, four runs per slot, and requests refresh stale data on demand.
23. **Editing announcements and events.** (Recorded December 11, 2026.) Users change their own; Managers and above also change those of lower-ranked authors; Administrators change anything. Archive and restore need Manager. Guests write nothing (marking as read is ignored). Parent items are read-only in a sub-network.
24. **Transit storage.** (Recorded December 11, 2026.) Timetables are stored in D1, one row per stop per network. Managers and above upload the v2 JSON with `PUT /api/transit/stops` and delete with `DELETE /api/transit/stops/:id`.

25. **Timetables are per network; sub-networks inherit.** (Recorded December 13, 2026.) No network gets timetables by default: Hisai (Kintetsu) and Takachaya (JR) exist only in the one preexisting network (the school, used for development), where a Manager uploads `docs/transit/hisai.json` and `takachaya.json` in Settings > Transit. A sub-network keeps reading its parent's stops (an own stop with the same id replaces the parent's). New dashboards start empty.

26. **Superseded.** The overhaul pause was lifted by decision 30.
27. **Guest and display ids are 0.** (Recorded December 14, 2026.) A guest session and a display screen sign in as a virtual user with `id: 0`, so frontend and Worker code must never test a user id for truthiness (`!userId`); compare with `null` or `undefined`. (This caused the empty guest dashboard: `useDashboard.js`.)
28. **Batch users.** (Recorded December 14, 2026.) `POST /api/users/batch` creates up to 10 users per request (a missing password is generated and returned once; each user succeeds or fails on its own; Administrators cannot be created this way) and can attach them to extra networks the caller moderates. `POST /api/networks/:id/members/batch` adds existing users to a network with one role. Settings > Users sends longer lists in chunks of 10.
29. **Guest request limit.** (Recorded December 14, 2026.) Guest sessions are limited to 120 requests per minute per session and IP (intended; duplicate 600-limit binding in the snapshot must be resolved before deployment) (`GUEST_LIMITER` in `wrangler.jsonc`; applied in `middleware/authenticate.js`). Display screens are not limited.

30. **UI overhaul resumed; PC first, phone later.** (Recorded December 14, 2026; lifts decision 26 for WS2 to WS5 except Phone Mode.) Work follows `docs/UI_Overhaul.md` in its build order. The PC and shared-screen layouts are finished first, then Phone Mode (WS4, still paused). Each module is overhauled after the other UI is done. Aluminium is the default theme. Custom themes stay, in their own picker section after the presets and the classic built-ins. **Typeface (changed December 14, 2026): Comfortaa for Latin text and readouts, with Zen Maru Gothic as the Japanese fallback** (Comfortaa has no Japanese glyphs; Zen Maru Gothic is the closest rounded match), in both `--font-sans` and `--font-mono`; revisit when the modules are overhauled. Fonts load from one `<link>` in `frontend/index.html`; the `@import` lines in `global.css` are gone. Weather and schedule CSS still name JetBrains Mono directly, so it stays in that link.
31. **Defaults are fixed, not editable.** (Recorded December 14, 2026; replaces the earlier plan of an Administrator-editable default.) The default theme (Aluminium) lives in `shared/constants/defaults/appDefaults.json`, and the default dashboard layout in `shared/constants/defaults/defaultDashboard.js`. "Default" means the fallback: anyone with no choice of their own (a new user, a guest, a display screen) gets them. New dashboards start empty. Nothing is copied into an account at creation; a user's dashboard layout is saved the first time they change or open it (as before). Making defaults editable per network can come back later.
32. **One component set (Ark UI).** (Recorded December 14, 2026.) Shared controls are built on Ark UI (`@ark-ui/react`, subpath imports) and styled with plain CSS from the theme tokens. They live in one place, `frontend/src/common/ui/`, and screens and modules import only from there, never from Ark directly. There is exactly one component per job: when a new control replaces an old one (the `Settings.*` controls, `common/Checkbox`, `common/Dialog`, `common/Pickers`, the date picker's own popover code, the Radix dropdown menu), every use is switched over and the old one is deleted in the same delivery. A new control is never added next to an old one with a different design, and a half-migrated state is not left behind. A control that cannot be fully migrated yet is listed in `docs/UI_Overhaul.md` under "Migration list".
33. **Fancy components (React Bits).** (Recorded December 14, 2026.) Copied in (JS + CSS variant, official CLI or copy-paste; not the third-party npm package), adapted to tokens, and kept in `frontend/src/common/fx/`. Licence is MIT with Commons Clause: fine for this app, not for reselling it. Rules: shared screens and display sessions get only light effects (animated numbers and text on readouts, small state transitions); canvas, WebGL and background effects are for PC and the login page only; every effect respects `prefers-reduced-motion`, and display sessions can be set to "motion off" by an Administrator.
34. **Ideas taken from CareerLink.** (Recorded December 14, 2026; project: github.com/ryuyafukuoka-cmyk/CareerLink, branch develop.) Ported and adapted to our tokens and `en.js` / `ja.js`: `Button`, `FormField` (context gives inputs their id, required mark and error), `Notice`, toasts (store plus `Toaster`), `useSubmitLock`, `useRetryAfter`, `AnimatedNumber`, the shared enter animation and `usePresence` pattern. Overlay behaviour (stacking, "dirty" asks before discarding, "busy" blocks closing, Dialog for small content and Drawer for long content) is rebuilt on Ark's Dialog instead of porting the hand-written focus trap. CareerLink's own Select, Combobox, Calendar, DropdownMenu and anchored-position code are not ported; Ark covers them. Not ported: its browser-only theme store (ours is stored on the server).
35. **Weather Lab page set aside.** (Recorded December 14, 2026.) The Weather Lab page (class `wxp`, `frontend/src/modules/weather/page/`) is left as it is: it is not migrated to the new components, not restyled, and not removed for now. It is outside the migration list, so decision 32 does not apply to it until the page is picked up again. Any future retirement of Weather Lab remains deferred. Bug fixes only.
36. **Guest session layout and theme.** (Recorded December 14, 2026; not built yet.) Moderators and Administrators choose the layout of a guest session by picking one from a set of selectable layouts, or by making a new one, either from zero or based on an existing layout. Guests can change the theme themselves; the choice is read-only for the server (guests cannot write), so it is remembered on that device only (browser storage) and applied over the default. Both need the layout library from WS3 (shipped presets plus saved layouts); until then the existing "use my layout" option stays.
37. **Step 2 delivery and tooling.** (Recorded December 14, 2026.) Step 2 (shared controls on Ark UI, `common/ui/`, per decisions 32 to 34) is delivered as one zip. Prettier and ESLint are added in that delivery, in the style the repo already uses (4 spaces, double quotes). The old global `*` font-family rule in `global.css` is removed in step 2.


38. **Global theme preference.** `user_settings.data.preferences.appearance.preferredTheme` stores the global choice; `currentTheme` is the effective visible theme returned by GET. Built-ins use canonical IDs, custom themes retain their IDs. Missing or inaccessible themes temporarily fall back to Aluminium without replacing the preference. Explicit selection replaces it. Legacy accounts use the most recently updated surviving per-network theme row until their next settings save (row timestamps may also reflect location changes). Location and theme visibility remain network-scoped. No schema migration.

## Details (confirmed December 14, 2026: already built, untested; see the status lines under WS8 to WS10)

**Guest sessions**
- QR link carries the code after `#`; the Worker exchanges it for a short-lived token tied to the session; no user row; session checked on every request; revocable
- Only selected items are shown; announcements and schedules are marked "visible to guests" per item; never user lists, private themes or locations, or exact coordinates
- All writes rejected on the server; slower polling and rate limits for guests

**Sub-networks**
- `networks.parent_id` (nullable), one level for now
- Content flows down only; sub-network views merge parent and own items, labelled by network
- Sub-network membership includes read access to the parent, not the reverse; parent roles apply to all sub-networks
- Parent themes and locations are usable in sub-networks
- Permission checks live in one shared function (`workers/src/lib/access.js`)

**Moderator seniority**
- A junior Moderator cannot edit, demote or remove a senior one
- `user_networks` records when the Moderator role was granted; losing and regaining it resets seniority
- In a sub-network, parent-network Moderators outrank sub-network Moderators regardless of date

**Display sessions**
- The screen shows a pairing code or QR; the approver names it and chooses its layout; each screen can be revoked on its own

**Admin dashboard**
- Panels: health, users, guest sessions, activity; Administrators see all networks, Moderators their own
- Log changes and security events only, auto-delete after about 90 days, never log passwords, tokens or guest codes, no editing from the app
- Update "last seen" at most every few minutes; link to Cloudflare's dashboard for usage figures at first


## Workstreams and current priorities

| Workstream | State |
|---|---|
| WS0 — Contracts | Written; synchronized in this documentation pass |
| WS1 — Networks and polling | Written; isolation acceptance pending |
| WS2 — Design system | Shared controls written; remaining migrations open |
| WS3 — Grid and editor | Editor and layout resource APIs present. Regression checks pending |
| WS4 — Phone Mode | On hold |
| WS5 — Module restyle | Designs and architecture approved. Phase 1 pending |
| WS6 — Network and account UI | Written; acceptance pending |
| WS8 — Cloudflare port | Previously deployed; current snapshot not verified |
| WS9 — Admin dashboard | Written; health history pending |
| WS10 — Guest and display | Written; layout library and acceptance pending |

Next for WS5 — follow the [phase gates](modules/IMPLEMENTATION_PLAN.md). Track deployment blockers and verification separately.

## Deployment and verification

- From `workers/`, run `npm run deploy` to build and deploy frontend and Worker together.
- The snapshot declares the `ICONS` R2 binding; confirm the bucket exists remotely.
- `workers/wrangler.jsonc` contains two `GUEST_LIMITER` entries (120 and 600). Resolve against decision 29 before deployment. No code change was made in this documentation pass.
- Historical credential exposure was recorded on December 11; rotate any real or reused exposed passwords. See historical notes.
- Verify permissions, guest write rejection, network isolation, nested selects, network setup rollback, both languages and dashboard persistence.

## Open decisions

- Phone navigation and guest-specific layout selection.
- Email login and MFA remain on hold.

## On hold

**AI timetable generator** (formerly WS7). Paused December 13, 2026; not scheduled, and it is not part of the order above. Notes kept for when it resumes:

- Server-side endpoint calling the Google AI API; key in Worker secrets only
- Output validated against the transit JSON schema, with a review-before-save step (model output is a draft, not real departure data)
- Restrict to manager/admin roles and rate-limit

## Later (ideas, not scheduled)

- Open campus: welcome mode (tour, campus map, event timetable); question box or live poll (needs its own rate-limited, moderated write permission)
- Emergency takeover (JMA warnings or an urgent notice); delivery is only as fast as polling
- Scheduled layouts by time of day; idle slideshow
- "Should I leave now?" (next train, walking time, rain chance)
- Send an announcement to a phone by QR
- Display health page; offline fallback with "updated at" time
- Network templates (copy themes and layouts, not people or private data)

## Handoff checklist for each chat

- State which workstream and which files are being touched
- Reference the layout JSON spec and API contract from WS0 instead of redefining them
- Record any new decisions back in this doc (`docs/HANDOFF.md`)
