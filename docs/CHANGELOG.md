# Historical development notes

Archived from the December 14 documentation snapshot. These notes are historical, may contradict current code or decisions, and are not an implementation contract. See [HANDOFF](HANDOFF.md) for current direction.

## Original handoff

# Co:Efficient UI Overhaul – Task Plan

Shared plan for splitting work across chats. Paste the relevant workstream brief (plus the Shared Context and Decisions sections) into a new chat.

Last updated: December 14, 2026 (after commit `11315fa` of Co-Efficient-Cloudflare, plus the uncommitted work of that day: guest dashboard fix, batch user creation and network attachment, Networks settings page, Account page, guest rate limit, removal of the dev quick-login). 

## Shared context

- Repo: github.com/TotallyNotWh4l3/Co-Efficient-AWS (public, so never commit `.env` or real passwords)
- Cloudflare repo: github.com/TotallyNotWh4l3/Co-Efficient-Cloudflare (public, same rule)
- Product: self-hosted-style school dashboard for shared displays and kiosks (clock, weather, schedule, announcements, transit, themes, users and roles), English and Japanese UI
- Stack (per repo README): React 19 + Vite, Radix UI (only `react-dropdown-menu` is installed today; replaced by Ark UI, decision 32), Lucide, Express, Zod, JWT auth, libSQL/SQLite. The existing AWS deployment (Amplify, Lambda, DynamoDB) is left as it is; the new Cloudflare app uses Workers and D1 instead
- Code conventions: module layouts use flex with space-between so no empty space is left at the bottom of a module; vanilla CSS with `:root` custom-property tokens; module lengths are multiples of a `--u` unit token derived from the dashboard cell size, with raw sizes only in `variable.css`; no hardcoded px/rem in module CSS
- Delivery: individual standalone files, each with its directory location stated; when a zip is asked for, it contains only new/changed files laid out from the repo root so it can be extracted over the repo
- Two codebases: Co-Efficient-AWS (running and usable; stays as it is for now) and Co-Efficient-Cloudflare (being built). For now only the Cloudflare repo is worked on; the AWS app is not touched.

## Decisions made

1. **Networks.** Multiple groups (e.g. School-A, School-B), at most about 50 users total. Schedules, announcements, themes, locations and weather settings are all per-network, so one group never sees another's data or exact coordinates. Network membership is managed by an Administrator, or by a Moderator within their own network.
2. **Multi-network users.** A user can belong to several networks and switch between them.
3. **Polling replaces SSE** (most or all of it).
4. **Grid.** A free-form cell grid: modules sit at any x/y with any width and height, instead of fixed column/row counts.
5. **Layouts.** Selectable presets plus user-made layouts, for both desktop and phone. On PC, a user can also choose and edit their phone layout.
6. **In-dashboard editing.** Replaces the Weather Lab page (class `wxp`). The dashboard shrinks slightly to leave a gap, and in that gap the user edits grid sizes, padding, themes and future options on the live dashboard.
7. **Phone Mode.** A separate layout, usability and use case, not a squeezed desktop grid.
8. **AI timetable generator (on hold, December 13, 2026; no longer a workstream, see "On hold").** Google AI API key, managed by the owner and kept server-side only. Input: station address, name and line. Output: transit timetable JSON (and animation display data).
9. **Database overhaul and user profile.** The database is redesigned as part of this work. Besides the username, each user has a Display Name, a User Icon and their own user settings.
10. **Roles.** There are five roles, from most to least powerful: Administrator, Moderator, Manager, User and Guest. An Administrator can do anything, in every network, including creating networks. A Moderator is like an Administrator but only inside their own network: they can add users to that network and change roles there, and cannot access any other network. A manager can add locations and themes usable across their network, and manage other people's schedules and announcements. A user can add their own themes and locations, visible only to that user (other users and managers cannot see or create them; Administrators can see them). A Guest is read-only, for kiosk displays and for visitors to the school.
11. **Two apps.** The AWS app is kept as it is for now. A separate Cloudflare app goes in a new repo, Co-Efficient-Cloudflare, built first as a usable port of the current features (WS8), with the overhaul applied on top afterwards.
12. **Cloudflare stack and password hashing.** Frontend as static assets, one Worker (Hono) as the backend, D1 as the database, a scheduled Worker for the weather refresh, R2 optional for icons, polling sync instead of SSE, and secrets kept as Worker secrets. Passwords use PBKDF2-HMAC-SHA256 with 100,000 iterations (the Workers Web Crypto maximum), a random per-user salt and a secret pepper, stored as `pbkdf2$sha256$100000$<salt>$<hash>` and compared in constant time.
13. **User settings and icon.** User settings cover Display Name, Theme, Location and Language. Theme and Location are remembered separately for each network. The User Icon is stored in R2.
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

25. **Timetables are per network; sub-networks inherit.** (Recorded December 13, 2026.) No network gets timetables by default: Hisai (Kintetsu) and Takachaya (JR) exist only in the one preexisting network (the school, used for development), where a Manager uploads `docs/transit/hisai.json` and `takachaya.json` in Settings > Transit. A sub-network keeps reading its parent's stops (an own stop with the same id replaces the parent's). A first-time default layout keeps a transit module's `stopId` and `directionId` only when the network can read that stop; otherwise the module shows \"select a stop\" (`workers/src/modules/dashboard/routes.js`, untested).

26. **Features first, UI overhaul on hold.** (Recorded December 14, 2026.) Until further notice only feature work is done. WS2 (design system and tokens), WS3 (grid engine and layout editor), WS4 (Phone Mode) and WS5 (module restyle) are paused, and so are edits to the modules for the overhaul; modules only get bug fixes. Still active: WS0 documents, WS1, WS6 (switcher and admin UI), WS9, WS10.
27. **Guest and display ids are 0.** (Recorded December 14, 2026.) A guest session and a display screen sign in as a virtual user with `id: 0`, so frontend and Worker code must never test a user id for truthiness (`!userId`); compare with `null` or `undefined`. (This caused the empty guest dashboard: `useDashboard.js`.)
28. **Batch users.** (Recorded December 14, 2026.) `POST /api/users/batch` creates up to 10 users per request (a missing password is generated and returned once; each user succeeds or fails on its own; Administrators cannot be created this way) and can attach them to extra networks the caller moderates. `POST /api/networks/:id/members/batch` adds existing users to a network with one role. Settings > Users sends longer lists in chunks of 10.
29. **Guest request limit.** (Recorded December 14, 2026.) Guest sessions are limited to 120 requests per minute per session and IP (`GUEST_LIMITER` in `wrangler.jsonc`; applied in `middleware/authenticate.js`). Display screens are not limited.

30. **UI overhaul resumed; PC first, phone later.** (Recorded December 14, 2026; lifts decision 26 for WS2 to WS5 except Phone Mode.) Work follows `docs/UI_Overhaul.md` in its build order. The PC and shared-screen layouts are finished first, then Phone Mode (WS4, still paused). Each module is overhauled after the other UI is done. Aluminium is the default theme. Custom themes stay, in their own picker section after the presets and the classic built-ins. **Typeface (changed December 14, 2026): Comfortaa for Latin text and readouts, with Zen Maru Gothic as the Japanese fallback** (Comfortaa has no Japanese glyphs; Zen Maru Gothic is the closest rounded match), in both `--font-sans` and `--font-mono`; revisit when the modules are overhauled. Fonts load from one `<link>` in `frontend/index.html`; the `@import` lines in `global.css` are gone. Weather and schedule CSS still name JetBrains Mono directly, so it stays in that link.
31. **Defaults are fixed, not editable.** (Recorded December 14, 2026; replaces the earlier plan of an Administrator-editable default.) The default theme (Aluminium) lives in `shared/constants/defaults/appDefaults.json`, and the default dashboard layout in `shared/constants/defaults/defaultDashboard.js`. "Default" means the fallback: anyone with no choice of their own (a new user, a guest, a display screen) gets them. Nothing is copied into an account at creation; a user's dashboard layout is saved the first time they change or open it (as before). Making defaults editable per network can come back later.
32. **One component set (Ark UI).** (Recorded December 14, 2026.) Shared controls are built on Ark UI (`@ark-ui/react`, subpath imports) and styled with plain CSS from the theme tokens. They live in one place, `frontend/src/common/ui/`, and screens and modules import only from there, never from Ark directly. There is exactly one component per job: when a new control replaces an old one (the `Settings.*` controls, `common/Checkbox`, `common/Dialog`, `common/Pickers`, the date picker's own popover code, the Radix dropdown menu), every use is switched over and the old one is deleted in the same delivery. A new control is never added next to an old one with a different design, and a half-migrated state is not left behind. A control that cannot be fully migrated yet is listed in `docs/UI_Overhaul.md` under "Migration list".
33. **Fancy components (React Bits).** (Recorded December 14, 2026.) Copied in (JS + CSS variant, official CLI or copy-paste; not the third-party npm package), adapted to tokens, and kept in `frontend/src/common/fx/`. Licence is MIT with Commons Clause: fine for this app, not for reselling it. Rules: shared screens and display sessions get only light effects (animated numbers and text on readouts, small state transitions); canvas, WebGL and background effects are for PC and the login page only; every effect respects `prefers-reduced-motion`, and display sessions can be set to "motion off" by an Administrator.
34. **Ideas taken from CareerLink.** (Recorded December 14, 2026; project: github.com/ryuyafukuoka-cmyk/CareerLink, branch develop.) Ported and adapted to our tokens and `en.js` / `ja.js`: `Button`, `FormField` (context gives inputs their id, required mark and error), `Notice`, toasts (store plus `Toaster`), `useSubmitLock`, `useRetryAfter`, `AnimatedNumber`, the shared enter animation and `usePresence` pattern, . Overlay behaviour (stacking, "dirty" asks before discarding, "busy" blocks closing, Dialog for small content and Drawer for long content) is rebuilt on Ark's Dialog instead of porting the hand-written focus trap. CareerLink's own Select, Combobox, Calendar, DropdownMenu and anchored-position code are not ported; Ark covers them. Not ported: its browser-only theme store (ours is per network on the server).
35. **Weather Lab page set aside.** (Recorded December 14, 2026.) The Weather Lab page (class `wxp`, `frontend/src/modules/weather/page/`) is left as it is: it is not migrated to the new components, not restyled, and not removed for now. It is outside the migration list, so decision 32 does not apply to it until the page is picked up again. Decision 6 (in-dashboard editing replaces it) still stands for later. Bug fixes only.
36. **Guest session layout and theme.** (Recorded December 14, 2026; not built yet.) Moderators and Administrators choose the layout of a guest session by picking one from a set of selectable layouts, or by making a new one, either from zero or based on an existing layout. Guests can change the theme themselves; the choice is read-only for the server (guests cannot write), so it is remembered on that device only (browser storage) and applied over the default. Both need the layout library from WS3 (shipped presets plus saved layouts); until then the existing "use my layout" option stays.
37. **Step 2 delivery and tooling.** (Recorded December 14, 2026.) Step 2 (shared controls on Ark UI, `common/ui/`, per decisions 32 to 34) is delivered as one zip. Prettier and ESLint are added in that delivery, in the style the repo already uses (4 spaces, double quotes). The old global `*` font-family rule in `global.css` is removed in step 2.

## Open decisions

- Phone Mode navigation pattern (single-column stack vs tab/bottom-nav); open, decided after the PC layouts are finished (decision 30).
- (Done December 13, 2026, as a Settings page for Managers and above, not in the admin dashboard: transit upload screen; storage is D1, decision 24)
- (Settled December 11, 2026: PBKDF2 login works on the deployed free-plan Worker.) Original note: whether PBKDF2 login fits the CPU limit. Local Node timing for one hash is about 22 ms, but that is not a Workers CPU measurement; test on a deployed Worker. Note a login for an unknown username does two hashes the first time (the dummy hash is created lazily), so measure that path too.
- Email login and MFA: **on hold** (December 14, 2026). Earlier proposal, kept for later: TOTP (authenticator app) required for Administrator, Moderator and Manager and optional for users; email only as an optional profile field; no email sending until password reset by email is wanted
- (Settled December 14, 2026: no. Moderators cannot see users' private themes and locations; only Administrators can.)
- (Settled: login is limited to 10 per minute per IP plus username, and 100 per minute per IP.)
- (Settled December 13, 2026: yes, a user's private themes and locations are deleted with the account; `migrations/0005_private_items_follow_user.sql`, which also removes rows already orphaned.)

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

## Workstreams

### WS0 – Data model and API contract (do first)

Everything else depends on this.

- Tables: `networks`, `user_networks (user_id, network_id, role)`, plus `network_id` on schedules, announcements, locations, themes, weather settings and layouts; the users table also gains display\_name and icon, and a user\_settings table (Display Name and Language per user; Theme and Location per user per network)
- Active network sent with every request (e.g. `X-Network-Id`), validated against membership on the server every time, never trusted alone
- Layout JSON spec: list of `{module, x, y, w, h, settings}` per device type (desktop, phone), stored per user per network
- Preset format (shipped with the app) vs user layouts
- Polling contract: `GET /api/sync?since=...` with per-network version counters and ETag/304
- Deliverable: schema, API list, and layout JSON spec
- Themes and locations carry an owner and a scope: network-wide (created by a manager or admin) or private (created by a user, visible only to them); role checks per network on every write
- Written as a logical model and API contract plus a physical schema of SQL tables for D1 (AWS is not being touched for now). The Cloudflare schema includes network\_id, display\_name and icon from the first version, with one default network at first.
- Also include `networks.parent_id`, `guest_sessions`, `display_sessions` and `audit_log` from the first version
- `user_networks` also stores `moderator_since`
- Roles in the schema: Administrator is a flag on the user; the per-network role in user\_networks allows moderator, manager, user and guest
- **Status:** the physical D1 schema is done in `workers/migrations/0001_init.sql` (all tables above, plus `sync_versions`, `user_network_settings`, `network_weather_settings`, `weather_cache`, announcement and schedule tables). Still to write: the logical model document, the API list, and the layout JSON spec (the `layouts` table currently stores today's `{ columns, rows, gap, padding, modules[] }` shape in `data`).

### WS1 – Backend: networks, membership and polling

- Depends on: WS0
- Network endpoints (Administrator only) and membership and role endpoints (Administrator anywhere, Moderator within their own network)
- Server-side network filtering on every query (network taken from validated membership)
- Per-network weather cache and refresh, keyed by location and network
- Remove SSE; add the sync endpoint
- Confirm the data layer works on Workers and D1

### WS2 – Design system and tokens

- Can start in parallel with WS0
- Tokens for color, type scale, spacing, radii, elevation, motion; light/dark; link to the theme editor (Normal and Advanced modes, sticky live preview)
- Shared primitives on Radix: card, button, input, modal, toast, tabs, chart wrappers
- Check Japanese string lengths in all primitives

### WS3 – Grid engine and layout editor

- Depends on: WS0 (layout JSON), WS2 (tokens)
- Free-form cell grid with unit-based sizing
- Collision and move handling (no overlaps, no "blocked" empty cells)
- In-dashboard edit mode: dashboard shrinks to reveal the margin panel (grid size, padding, themes, future options); retires Weather Lab (`wxp`)
- Presets plus save-your-own layouts

### WS4 – Phone Mode

- Depends on: WS0, WS2
- Phone navigation and module layouts
- Phone presets and custom layouts
- PC-side editor for choosing and editing the phone layout

### WS5 – Module restyle

- Depends on: WS2, WS3 (for module sizing rules)
- Weather, Schedule, Announcements, Transit, each rebuilt on the primitives; each module readable at multiple sizes
- Two contexts: glanceable large-type kiosk mode, and denser interactive admin mode

### WS6 – Network switcher and admin UI

- Depends on: WS1
- Switcher in the shell; refetch and cache keyed by network on switch
- Admin screens for networks and memberships
- User profile and settings screens: display name, user icon, per-user preferences

### WS8 – Cloudflare port (new repo)

- Goal: a usable port of today's app (same modules) in the new repo Co-Efficient-Cloudflare; the AWS app stays unchanged
- Mapping: frontend as static assets; one Worker (Hono) with a route group per module (auth, users, settings, dashboard, weather, schedule, announcements, locations, geocoding, themes, transit, time, sync); D1 database (SQLite, so the existing schema, migrations and seeds are largely reusable); scheduled Worker for the Open-Meteo refresh; the Electron app only needs its URL changed
- Secrets (JWT secret, password pepper, API keys) are Worker secrets, never committed; seed passwords come from secrets, not a config file
- Password hashing: the PBKDF2 scheme in decision 12
- Free-plan limits to design around (Cloudflare docs, December 2026): 100,000 requests per day, about 10 ms of CPU per request, D1 limited to 5 million rows read and 100,000 rows written per day; the polling interval and sync endpoint must stay cheap
- Build order: (1) repo skeleton, D1 schema and login; (2) users, settings, themes, locations, dashboard layout; (3) weather and its cron refresh; (4) schedule and announcements; (5) transit, with timetables in D1 or R2 instead of files; (6) deploy and point Electron at it
- Needed from the owner before starting: backend/shared/db (schema, migrations, seeds) and one sample module such as auth, from Co-Efficient-AWS (provided; repo now contains them)

**Status (December 11, 2026, commit `eeccfbb` "Cloudflare Preperations")**

Step 1 is mostly in place under `workers/`:

- Done: `wrangler.jsonc` (static assets from `../frontend/dist`, `/api/*` to the Worker, D1 binding `DB`, login rate limiter `LOGIN_LIMITER`, dev port 3001); `migrations/0001_init.sql`; `src/index.js` (Hono app, secure headers, CORS for dev, 100 KB body limit, `GET /api/time`); `src/lib/password.js` (decision 12 scheme; round trip checked locally); `src/lib/token.js` (HS256 JWT, 24 h, `token_version` checked); `src/lib/access.js` (network and role resolution, roles read from the database on every request); `src/middleware/authenticate.js`; `src/modules/auth/routes.js` (`POST /api/auth/login`, `GET /api/auth/me`); `scripts/seed.js` (first Administrator from secrets, refuses weak password on remote).
- Not yet done: `workers/.dev.vars.example` was empty (now filled); `database_id` in `wrangler.jsonc` is still the all-zero placeholder until `wrangler d1 create`; no `npm install` / deploy has been run; step 1 has not been tested on a real Worker (CPU limit question under Open decisions).
- Step 2, part 1 written (December 11, 2026): `users`, `settings`, `themes` and `locations` route groups, `middleware/requireRole.js`, `lib/permissions.js`, `lib/visibility.js`, `lib/sync.js`, and `migrations/0002_seed_defaults.sql` (built-in themes and the default location for the Default network). Roles come from the active network; Moderators manage users inside their network with the seniority rule; private themes and locations are visible to their owner and Administrators only; every network-wide write bumps `sync_versions`. A local run (wrangler dev + local D1) exercised users, seniority, themes, locations, settings and sub-network reading; the Guest write block was NOT confirmed (the test account was set up wrongly), so check it first.
- Step 2, part 2 written (December 11, 2026, untested): `dashboard` route group (`workers/src/modules/dashboard/routes.js`), same endpoints as the AWS app, one layout per user per network per device (`?device=desktop|phone`, default desktop), saved with optimistic versioning, built on `shared/utils/grid.js` and the default dashboard. A Guest gets the default or saved layout without anything being written. The default weather module points at `default-location`.
- Step 2, part 3 written (December 11, 2026, untested): `GET /api/sync` (`workers/src/modules/sync/routes.js`). Returns `{ networkId, parentId, versions, parent }` (per-resource counters of the active network and its parent) with an ETag; a matching `If-None-Match` gets a bodyless 304. Resources bumped so far: `themes`, `locations`, `users`; schedule and announcements will bump theirs in step 4. Dashboard layouts are per user and not part of sync.
- Step 2 is otherwise complete. Optional leftover: Moderator-visible layouts of other users, if wanted.
- Known limits of part 1: built-in themes and locations keep their original ids, so a new network needs its own copies with new ids (when network endpoints are written); a Moderator who inherits the role from a parent network outranks sub-network Moderators, but this has no UI yet; `GET /api/users` and `/auth/me` both return real role names (including `moderator` and `guest`); the Moderator-to-Manager mapping (`legacyRole`) is removed.
- Step 3 written (December 11, 2026, untested): `weather` route group (`workers/src/modules/weather/`: `routes.js`, `service.js`, `openMeteo.js`, `formatter.js`), the `scheduled` handler in `src/index.js`, cron triggers in `wrangler.jsonc`, and cache removal when a location's coordinates change. If Open-Meteo fails, old cached data is served. Check CPU time of a cache miss and a cron run on a deployed Worker (about 10 ms limit on the free plan). `network_weather_settings` is not used yet.
- Deployed December 11, 2026 to `co-efficient.atlanticwhale727.workers.dev`: login, weather and the cron run worked on the live Worker.
- Step 4 written (December 11, 2026, untested): `announcements` and `schedule` route groups, `lib/content.js`, hourly auto-archive of announcements older than 30 days, sync counters `announcements`, `schedule` and `scheduleTags`. The AWS `/sync` endpoints of both modules are not ported. `today` and `upcoming` accept `?date=`, defaulting to the Asia/Tokyo date.
- Step 5 written (December 11, 2026, untested): `transit` and `geocoding` route groups, `migrations/0003_transit.sql`, `zod` added to `workers/package.json`, sync counter `transit`. Check CPU time of a large timetable upload on the free plan.
- Frontend switched to the Worker API (December 11, 2026, untested): `RealtimeContext.jsx` polls `/api/sync` every 30 s (`VITE_POLL_INTERVAL_MS`) and hooks reload with `useSync`; weather reloads at XX:02/17/32/47; dashboard reloads when the tab becomes visible; `poller.js` and `sseUrl.js` removed; `GET /api/settings` returns defaults for users who never saved. Five roles and network switching in the frontend (December 13, 2026, untested): `shared/utils/roles.js` is the one place for role checks; `modules/network/` (switcher inside the sidebar account menu, shown only with two or more networks); `apiClient` sends `X-Network-Id`; `App.jsx` remounts everything below the auth layer when `user.networkId` changes. Moderators see the Users settings page; guests get no add buttons. Transit upload screen (December 13, 2026, untested): Settings > Transit (`modules/transit/TransitSettings.jsx`, Manager and above) picks a v2 JSON file, sends it with `PUT /api/transit/stops`, shows the server's error list, and lists and deletes the network's stops. Guest QR (December 13, 2026, untested): the link is `<origin>/#guest=<code>`; `useAuth.js` takes the code out of the address bar on load, exchanges it with `POST /api/guest/login`, and renews the guest token every 6 hours (tokens last 24 h, so a screen that was off for a day lands on the login page; use a display session for permanent screens). Settings > Guest access (`modules/guest/`, Moderator and above) creates sessions (name, duration, optional sub-networks, optional "use my layout"), shows the QR once with `qrcode.react` (new dependency; `package-lock.json` updated), and lists and revokes sessions. `/api/auth/login` 401s no longer trigger the expired-session redirect. Guest polish (December 13, 2026, untested): Interface, Modules and Dashboard settings pages now need the User role (`minRole` in `shared/constants/interface/options.js`), the settings page opens on the first page the person can see, the sidebar's settings button and the weather page's edit controls are hidden for read-only accounts (`canWrite`), and QR guest sessions poll `/api/sync` every 120 s instead of 30 s (`VITE_GUEST_POLL_INTERVAL_MS`; display sessions keep the normal pace). Display session screens (December 13, 2026, untested): `modules/display/`. Screen side: the login page has "Use this device as a display screen" (also opened by `<origin>/#display`, and automatically on a device that was paired before, so a revoked screen shows a new code instead of the login form); `DisplayPairing.jsx` calls `POST /api/display/pair` with plain axios, shows the code, polls `/api/display/pair/status` every 4 s, gets a new code when it expires (every 10 minutes) and, once approved, signs in with the `ds_...` token through `useAuth().startDisplay`. A display session has no Log out item in the sidebar menu. Admin side: Settings > Displays (`DisplaySettings.jsx`, Moderator and above) enters the code with a name, optional sub-networks and "use my layout", and lists paired screens with rename, use my layout / default layout, and revoke (revoked ones are hidden). Admin dashboard screen (December 13, 2026, untested): sidebar section "Admin" for Moderators and Administrators (`modules/admin/`, `sections.js`, `Dashboard.jsx`). Fixed layout, nothing editable. Health cards from `GET /api/admin/overview` (database, users, networks, active guest sessions, display screens with last seen, weather cache with a warning after an hour without a refresh), refreshed by hand or every 60 s while the tab is visible; Activity from `GET /api/admin/audit` (50 per page, "Show older entries", readable sentence per action, actor and network, relative time with the exact time on hover); a link to the Cloudflare dashboard for request counts. Users, guest sessions and screens appear as counts only; their lists stay in Settings. Frontend leftovers: none (done December 14, 2026, see below).
- Step 6 (December 13, 2026, untested): `electron-main.js` no longer starts a backend; it opens `https://co-efficient.atlanticwhale727.workers.dev` (override with `COEFFICIENT_URL`). Packaging no longer bundles `backend/`.
- Backend round 2 (December 13, 2026, untested): `networks` route group (`GET /api/networks` for the switcher; `POST` creates a top-level network (Administrator) or a sub-network (Administrator or Moderator of the parent); `PATCH` renames; `DELETE ?confirm=<name>`; `GET/PUT/DELETE /api/networks/:id/members[/:userId]` adds, changes and removes members); a new top-level network gets its own built-in themes and locations with ids `<id>@<networkId>` and `GET /api/settings` maps the default theme and location to them; `PATCH /api/users/me/password` (current password required, returns a new token); `lib/audit.js` (user, member, network and password changes are logged; entries older than 90 days are deleted daily by the cron); `admin` route group (`GET /api/admin/overview`, `GET /api/admin/audit`) for WS9; `lib/authority.js` (seniority rules shared by users and members); `migrations/0004_integrity.sql` (triggers: Moderators need `moderator_since`, sub-networks stay one level); `scripts/reset-password.js` (`npm run db:reset-password -- <username> --local|--remote`, with `NEW_PASSWORD`).
- Guest sessions, backend (December 13, 2026, untested): `guest` route group. `POST /api/guest/login {code}` (public; the QR link carries the code after `#`) returns a token for a virtual guest user (id 0, role `guest`, no user row); `POST /api/guest/refresh` renews it; Moderators and above manage sessions with `GET/POST /api/guest/sessions` (`{ name, expiresInHours?, subNetworks? }`; no expiry = 24/7 and then no sub-networks; the code is returned once and only its SHA-256 is stored) and `DELETE /api/guest/sessions/:id`. `middleware/authenticate.js` looks the session up on every request, so revoking works at once, and only lets the guest use the session's network or its chosen sub-networks. A guest session sees only announcements and events marked `guestVisible` (set by Managers and above on create and edit), never the archive, and gets no exact coordinates (locations and weather). Server-side guest rate limit: done December 14, 2026 (decision 29).
- Display sessions, backend (December 13, 2026, untested): `display` route group and `migrations/0006_display_pairings.sql`. The screen calls `POST /api/display/pair` (public) and shows the returned `pairingCode` (valid 10 minutes); an Administrator or Moderator approves it with `POST /api/display/pair/approve { code, name, layout?, subNetworks? }`; the screen polls `GET /api/display/pair/status` with its token as Bearer until it says `approved`, then uses the same token (`ds_...`, only its SHA-256 is stored) for all requests. `GET/PATCH/DELETE /api/display/sessions[/:id]` list, rename or re-layout (bumps sync counter `displays`) and revoke one screen. A display is read-only (role `guest`) but sees internal items and exact locations, is checked on every request, and its `last_seen_at` is updated at most every 5 minutes. A guest or display session can have a fixed layout (`layout`: `"mine"` copies the creator's saved desktop layout, or a layout object); `GET /api/dashboard` returns it for that session. `GET /api/auth/me` now returns `kind` (`user`, `guest` or `display`).
- User icons, backend (December 13, 2026, untested): `PUT /api/users/me/icon` (raw PNG, JPEG or WebP body, up to 200 KB, checked by its first bytes, no SVG), `DELETE /api/users/me/icon`, `GET /api/users/:id/icon` (needs the login token, so the frontend loads it as a blob; visible to yourself, to Administrators' icons and to members of the active network or its parent, never to guest sessions). `/auth/me`, `/auth/login` and `GET /api/users` now include `icon` (a version string for cache busting, or null). The R2 binding `ICONS` is commented out in `wrangler.jsonc` until the bucket `coefficient-icons` exists; without it the endpoints answer 501. Deleting an account deletes its icon object. The frontend should shrink images to about 256x256 before upload.
- Still open: the logical model document, API list and layout JSON spec (WS0).
- December 14, 2026 (untested): Settings > Networks (`modules/network/NetworkSettings.jsx`, Moderator and above: create, rename, delete; Administrators create top-level networks, Moderators sub-networks); Settings > Users gained batch creation and bulk network attachment (`BatchUserSettings.jsx`); Settings > Account (`modules/account/`, User and above: display name, icon upload resized to 256x256 in the browser, password change that stores the new token); `UserAvatar` shows the icon in the header user button; `DevQuickLogin`, its CSS and `devLogin`/`getDevUsers` are removed (the Worker never had those routes); guest request limit (decision 29). Icons still need the R2 bucket (see `wrangler.jsonc`); until then the Account page says icon storage is not set up.
- Repo clean-up (December 13, 2026): `backend/`, `infra/`, `start.bat`, the old `LOCAL.md` and the AWS root scripts are removed; `LOCAL.md`, `README.md`, `.gitignore` and the root `package.json` are rewritten for Cloudflare. The transit format doc and sample timetables moved to `docs/transit/`. Left for later: the frontend's dev quick-login code (`DevQuickLogin.jsx`, the Worker has no such route) and old comments that mention `backend/`.

**Update (December 13, 2026, untested)**

- Settings > Networks (`modules/network/NetworkSettings.jsx`, Moderator and above): create, rename and delete networks and sub-networks, manage members.
- Settings > Profile (`modules/profile/`, User and above): display name, icon (shrunk to 256x256 JPEG) and password change; the sidebar shows the icon.
- Dev quick login removed.
- Guest requests are limited to 600 per minute per session and IP (`GUEST_LIMITER` in `wrangler.jsonc`).
- These replace the earlier "not done" notes for the icon upload screen, storing the new token, `DevQuickLogin.jsx` and guest rate limits.
- WS0 documents written: `DATA_MODEL.md`, `API.md`, `LAYOUT_SPEC.md`.
- Still open: enable R2 (`coefficient-icons`).

### WS9 – Admin dashboard

- Depends on: WS1, WS2
- Fixed layout (no layout editor): health, users, guest sessions, activity/logs
- **Status (December 13, 2026, untested):** backend `admin` routes and the frontend screen (sidebar "Admin", `frontend/src/modules/admin/`) are written; see the frontend status line under WS8. Lists (December 14, 2026, untested): the Users, Active guest sessions and Display screens cards are buttons that open a read-only list below the cards (`modules/admin/AdminLists.jsx`; backend `GET /api/admin/users`, `/api/admin/guest-sessions`, `/api/admin/screens`, same scope as the overview, nothing secret returned; changes stay in Settings). Not done: a health history.

### WS10 – Guest and display sessions

- Depends on: WS0, WS1
- Session management, QR code, guest login and read-only enforcement
- Display pairing, per-screen layout and revocation
- **Status (December 13, 2026, untested):** backend and frontend are written for guest sessions (QR, Settings > Guest access) and display sessions (pairing screen, Settings > Displays). Guest rate limit done (decision 29).

## Suggested order

The work happens in two stages: the Cloudflare port first, then the rest, which applies on top of the port.

1. **Create the Cloudflare port (WS8)**, in its own repo.
2. **Then the rest (WS0 to WS6, WS9 and WS10)**, in this order:
   - WS0 and WS2 in parallel
   - WS1 and WS3
   - WS4, WS5 and WS6
   - WS9 and WS10 after WS1 (WS9 also needs WS2)

## Repo review findings (December 11, 2026)

1. **Security (fixed in this zip, action needed from you):** `backend/shared/db/seedUsers.config.js` in the public repo contained a real-looking admin password in the latest commit, and the previous commit contained a list of staff usernames and passwords. Both stay readable in git history. The zip replaces it with the `CHANGE_ME` placeholder. Change any password that was ever used for real, anywhere it was reused. If you want history cleaned, use `git filter-repo` and force-push, but treat the passwords as exposed regardless.
2. **Bug (fixed in this zip):** `access.js` gave a sub-network member the `user` role on the parent network, which allowed writes there. It now returns `guest` (read-only), matching decision 20.
3. **Gap:** `.dev.vars.example` was empty; now filled with the four variables the code reads (`JWT_SECRET`, `PASSWORD_PEPPER`, `SEED_ADMIN_PASSWORD`, `ALLOWED_ORIGINS`).
4. **Checked and fine:** `hono ^5.0.1` and `wrangler ^4.173.1` both exist on npm; all Worker files pass a Node syntax check; the password hash round trip works.
5. **Minor, not changed:** `user_networks.moderator_since` is not enforced when the role is `moderator` (a CHECK constraint or trigger would help); `INSERT OR IGNORE` in the seed script means a wrong first password is not corrected by re-running it (use a reset script once one exists).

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

## Status log: UI overhaul step 1 (December 14, 2026, untested)

- Tokens in `frontend/src/shared/styles/variable.css`: font, type scale, radius, border width, motion; the colour fallbacks are now Aluminium. `global.css` uses `--font-sans`, which (like `--font-mono`) is Noto Sans JP for now; the clock readout uses `--font-mono` and tabular figures. `useTheme.js` also sets the variables the theme format has no key for (hover, active, selected, focus, scrollbar, status backgrounds). Weather and schedule CSS still name JetBrains Mono directly; they change with their module overhaul.
- Six presets (Paper, Sage, Aluminium, Concrete, Graphite, Midnight) in `workers/migrations/0007_preset_themes_and_defaults.sql` for every top-level network (`appearance.group` = light, neutral or dark). Shadows are hard offsets without blur. Apply with `wrangler d1 migrations apply`. (If an earlier version of this migration was already applied, an unused empty `network_defaults` table may exist; it can be dropped.)
- Theme picker is grouped (`modules/themes/themeGroups.js`, `Settings.Select` accepts `group`).
- Default theme: `shared/constants/defaults/appDefaults.json`, read by `defaultSettings.js`. `GET /api/settings` falls back to it, also for users who saved settings but never picked a theme in the network. The old `dark-default` and `light-default` stay as "Classic".
- Not done yet: build-order steps 2 to 7 of `docs/UI_Overhaul.md`.

## Status log: UI overhaul step 2, part 2 (December 14, 2026, untested)

- Fonts: see decision 30. `--font-comf` is removed; `--font-sans` and `--font-mono` are `"Comfortaa", "Zen Maru Gothic", system-ui, sans-serif`. The global `*` font-family rule is gone (decision 37); `body` sets the font and form controls inherit it.
- New in `frontend/src/common/ui/`: `Switch`, `FormField` (with `useField.js`; `TextInput` and `TextArea` take their id, required mark, invalid state and description from it), `ConfirmDialog` (moved from `modules/settings/`), and `toast.js` plus `Toaster` (mounted once in `App.jsx`; `toast.success(...)` and friends). The one per-page message that was a toast (password set in Settings > Users) now uses it. `common.close` added to `en.js` and `ja.js`.
- Deleted: `Settings.Switch` and its CSS (it had no users), `modules/settings/ConfirmDialog.jsx` and `confirm-dialog.css`.
- Prettier and ESLint were already in place (`.prettierrc`, `frontend/eslint.config.js`, `npm run lint` and `npm run format` in `frontend/package.json`); nothing added.
- Still open in step 2: switching existing pages to `FormField`, Drawer, `AnimatedNumber`, `gallery.html`, and the remaining ad hoc buttons, plain inputs, native selects and popovers.

## Status log: UI overhaul step 2, part 3 (December 14, 2026, untested)

- `common/ui/DatePicker.jsx` (Ark date picker; day, month and year views, Today and Clear buttons, typed input accepts full-width digits and `- . /`, `ja-JP` or `en-US` by the language setting, Sunday first) and `common/ui/TimePicker.jsx` (Ark popover, hour and minute columns). Values stay `YYYY-MM-DD` and `HH:MM`. Differences from the old picker: it closes after a pick (no \"Done\" button), and an out-of-range typed date is clamped by Ark instead of ignored. `parseDate` comes from `@ark-ui/react/date-picker`, so no new dependency.
- Deleted: `common/DatePicker/` (all files, including `DateField`) and `common/Pickers/`. `ScheduleEventFormModal.jsx` now imports the new ones.


## Status log: UI overhaul step 2 follow-up (untested)

- Owner cancelled the component gallery. See UI_Overhaul.md for migration status.
- Schedule event Drawer, shared text controls, selected FormField wrappers, native selects and checkbox migration, and original AnimatedNumber helper delivered. Remaining specialized controls and overlays are not yet fully migrated.

## Status log: UI overhaul step 3.1 (untested)

- Settings uses the shared Dialog as a large centered modal. Basic, Advanced and bottom navigation groups retain existing pages and role checks. General/Appearance consolidation follows in step 3.2.
- Future per-user choice of centered modal or side panel is deferred; no preference or API added yet.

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


## Original UI progress notes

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
