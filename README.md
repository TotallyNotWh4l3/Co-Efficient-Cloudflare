# Co:Efficient

A self-hosted, local-network dashboard for shared displays and kiosks. Co:Efficient puts the clock, weather, schedule, announcements, and train/bus departures on one customizable screen, served from Cloudflare (static assets plus one Worker with a D1 database).

It can be opened in any browser, or run as a standalone desktop window through Electron.

## Features

- **Modular dashboard**: arrange modules on a grid and configure each one individually.
- **Clock**: uses server time, so kiosks with drifting clocks stay accurate (`GET /api/time`).
- **Weather**: forecasts from [Open-Meteo](https://open-meteo.com/), refreshed by a cron trigger, with current conditions, hourly and daily views, charts, sun arc, moon phase, and alerts. Locations are searchable through the built-in geocoding module.
- **Schedule**: calendar with tags and Japanese public holidays (via `@holiday-jp/holiday_jp`), plus a "today" view.
- **Announcements**: any user can post; includes read tracking, archiving, an audit log, and rate limiting.
- **Transit**: station and bus-stop timetables stored in D1 and uploaded as JSON by managers. Timetables belong to one network; a sub-network also reads its parent's.
- **Themes**: light and dark defaults, plus a theme customizer with live preview.
- **Networks and roles**: JWT authentication; Administrator flag plus per-network roles (moderator, manager, user, guest), sub-networks and a network switcher. See `docs/HANDOFF.md`.
- **Guest and display sessions**: a QR code gives visitors read-only access without an account; the organization's own screens are paired once with a code and can be revoked one by one (see below).
- **Admin dashboard**: health of the database, users, sessions and weather cache, plus an activity log (Moderators and Administrators).
- **Updates**: displays poll `GET /api/sync` (ETag and per-resource counters) instead of using Server-Sent Events.
- **Languages**: English and Japanese UI.

## Tech stack

| Layer         | Technology                                                    |
| ------------- | ------------------------------------------------------------- |
| Frontend      | React 19, Vite, React Compiler, Radix UI, Lucide icons, Axios |
| Backend       | Cloudflare Worker (Hono), Zod, PBKDF2 password hashing, JWT   |
| Database      | Cloudflare D1 (SQLite), migrations in `workers/migrations/`   |
| Desktop shell | Electron, packaged with electron-builder (Windows installer)  |

## Project structure

```
Co-Efficient-Cloudflare/
├── workers/
│   ├── migrations/         # D1 schema and seed SQL
│   ├── scripts/            # seed.js (first Administrator)
│   ├── src/
│   │   ├── modules/        # One folder per feature: auth, users, settings, dashboard, weather,
│   │   │                   # schedule, announcements, locations, geocoding, themes, transit, sync,
│   │   │                   # networks, guest, display, admin
│   │   ├── lib/            # access, permissions, password, token, sync helpers
│   │   ├── middleware/     # authenticate, requireRole
│   │   └── index.js        # Hono app, scheduled handler
│   └── wrangler.jsonc
├── frontend/               # React app (modules mirror the Worker modules)
├── shared/                 # Constants and grid utilities used by both sides
├── docs/                   # HANDOFF.md (plan and decisions), transit/ (format and samples)
├── electron-main.js        # Electron wrapper (opens the deployed Worker URL)
├── LOCAL.md                # Local development and deploy steps
└── package.json            # Root scripts (dev, deploy, electron, package)
```

## Getting started

See [`LOCAL.md`](LOCAL.md) for setup, running locally and deploying.

## Desktop app (Electron)

`electron-main.js` opens the deployed Worker (`https://co-efficient.atlanticwhale727.workers.dev`). Set `COEFFICIENT_URL` to use another address, for example `http://localhost:3001` while `npm run dev:workers` is running.

```bash
npm run electron
npm run package   # Windows installer
```

Electron writes a log to the app's user-data folder as `app-log.txt`.

## Roles

Administrator is a flag on the user. Inside each network a user is a moderator, manager, user or guest. The rules are described in `docs/HANDOFF.md` (decisions 10, 19 and 20) and enforced in `workers/src/lib/access.js` and `workers/src/middleware/requireRole.js`.

## Guest links and display screens

- **Guest session** (Settings > Guest access, Moderator and above): creates a QR code whose link is `<origin>/#guest=<code>`. The code is shown once. Guests are read-only, see only items marked as visible to guests, and poll less often (every 120 s by default).
- **Display screen** (Settings > Displays, Moderator and above): on the screen, choose "Use this device as a display screen" on the login page, or open `<origin>/#display`. It shows an 8-character code; enter it under Settings > Displays. A paired screen is read-only, sees internal items, and can be renamed, given its own layout or revoked at any time. After a revoke it shows a new code.

## Adding transit timetables

Managers and above upload a timetable file with `PUT /api/transit/stops` and remove a stop with `DELETE /api/transit/stops/:id`. The file format and sample files are in [`docs/transit/`](docs/transit/) (the format description is in Japanese). Invalid files are rejected with a 400 response that lists the problems.

## API overview

All routes live under `/api`:

`/auth` · `/users` · `/settings` · `/dashboard` · `/weather` · `/schedule` · `/announcements` · `/locations` · `/geocoding` · `/themes` · `/transit` · `/networks` · `/guest` · `/display` · `/admin` · `/sync` · `/time`

## Frontend development

```bash
cd frontend
npm run dev       # start the Vite dev server
npm run build     # production build into frontend/dist
npm run lint      # run Oxlint
```

The React Compiler is enabled, which makes dev and build slightly slower.
