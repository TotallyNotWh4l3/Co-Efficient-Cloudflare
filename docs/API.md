# API list

Base path `/api`. Source of truth: `workers/src/modules/*/routes.js`.

- Send `Authorization: Bearer <token>` (login, guest or `ds_` display token). `X-Network-Id` selects the network.
- Minimum role is checked in the active network: guest < user < manager < moderator < admin. "any" = signed in; "public" = no token.
- Errors are `{ "message": "..." }`. Body limit 100 KB (timetables 512 KB, icon 256 KB).

| Method and path | Minimum | Notes |
|---|---|---|
| GET `/time` | public | Server clock |
| POST `/auth/login` | public | Rate limited |
| GET `/auth/me` | any | Current user, role, network |
| PATCH `/users/me` | user | `{ displayName }` |
| PATCH `/users/me/password` | user | `{ currentPassword, newPassword }`, returns a new token |
| PUT, DELETE `/users/me/icon` | user | Raw image body; 501 without R2 |
| GET `/users/:id/icon` | any | Image |
| GET, POST `/users` | moderator | List / create accounts |
| PATCH `/users/:id/role`, `/users/:id/password` | moderator | |
| DELETE `/users/:id` | moderator | |
| GET `/networks` | any | Networks you can see, with your role |
| POST `/networks` | checked in handler | `{ name, parentId }` |
| PATCH, DELETE `/networks/:id` | checked in handler | Delete needs `?confirm=<name>` |
| GET `/networks/:id/members` | checked in handler | |
| PUT, DELETE `/networks/:id/members/:userId` | checked in handler | PUT `{ role }` |
| GET `/admin/overview`, `/admin/audit` | moderator | |
| GET `/dashboard` | any | `?device=desktop\|phone` |
| PATCH `/dashboard/layout` | user | `{ name, columns, rows, gap, padding }` |
| POST `/dashboard/modules` | user | `{ type, settings, layout: { w, h } }` |
| PATCH `/dashboard/modules/:id/layout` | user | `{ w, h }` |
| PATCH `/dashboard/modules/:id/position` | user | `{ cellIndex }`, 409 if it doesn't fit |
| PATCH `/dashboard/modules/:id/settings` | user | `{ key, value }` |
| DELETE `/dashboard/modules/:id` | user | |
| GET `/settings` | any | |
| PUT `/settings` | user | |
| GET `/themes`, `/locations` | any | |
| POST `/themes`, `/locations`; PATCH, DELETE `…/:id` | user | |
| GET `/weather` | any | |
| GET `/geocoding/search`, `/geocoding/reverse` | user | Rate limited |
| GET `/sync` | any | Resource versions |
| GET `/announcements`, `/recent`, `/archive`, `/unread-count` | any | Paths under `/announcements` |
| POST `/announcements/:id/read` | any | |
| POST `/announcements`; PATCH, DELETE `/announcements/:id` | user | |
| POST `/announcements/:id/archive`, `/restore` | manager | |
| GET `/announcements/:id/logs` | admin | |
| GET `/schedule`, `/schedule/today`, `/upcoming`, `/range`, `/tags` | any | |
| POST `/schedule`; PATCH, DELETE `/schedule/:id` | user | |
| POST `/schedule/tags`; DELETE `/schedule/tags/:id` | manager | |
| GET `/transit/stops`, `/transit/stops/:id` | any | |
| PUT `/transit/stops`; DELETE `/transit/stops/:id`; GET `/transit/errors` | manager | |
| POST `/guest/login` | public | `{ code }`, rate limited |
| POST `/guest/refresh` | guest session | |
| GET, POST `/guest/sessions`; DELETE `/guest/sessions/:id` | moderator | |
| POST `/display/pair`; GET `/display/pair/status` | public | Screen side of pairing |
| POST `/display/pair/approve` | moderator | |
| GET `/display/sessions`; PATCH, DELETE `/display/sessions/:id` | moderator | |
