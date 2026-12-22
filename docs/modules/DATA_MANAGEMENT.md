# Data fetching and cache policy

[Specification](../MODULE_OVERHAUL_SPEC.md) · [Configuration](CONFIGURATION.md)

## Boundaries

Introduce TanStack Query for remote module data. Retain API services and authentication, settings, dashboard, dialog and synchronization contexts. Keep page, chart, date and interaction state local per instance. Keep the existing Worker weather cache and shared server clock. Move `shared/sse/RealtimeContext.jsx` toward `shared/sync/SyncContext.jsx` with compatible imports during transition.

Group query client, key factories, policy, scope and invalidation helpers in `frontend/src/shared/query/`. Use memory only. A query key includes resource, opaque session/access scope, active network and every parameter changing the response. Never include raw credentials. Exclude layout and module IDs, theme, header, local page and dimensions unless they genuinely change the server request.

| Resource | Additional identity | Proposed refresh | Inactive retention |
|---|---|---|---|
| Weather | Location ID | Once per location at :02, :17, :32, :47 | 30 min |
| Transit | Stop list or stop ID | Sync and 30 min fallback | 30 min |
| Schedule | Today, exact date range, or upcoming limit | Sync, date boundary and 5 min fallback | 10 min |
| Announcements | Recent or all and server filters | Sync and 5 min fallback | 10 min |
| Schedule tags | Applicable server filters | Sync and 30 min fallback | 30 min |
| Clock | Existing server time utility | Retain synchronization. Advance locally. | Shared utility |

Share in-flight reads and one refresh schedule per active key. Manual refresh updates all subscribers. Compute countdowns, train positions and departure rollover locally while the timetable is valid. A hidden tab suspends periodic work. On return, recheck stale resources once and resume aligned schedules.

## Synchronization and writes

Keep centralized `/sync` polling with ETags, unchanged-response handling and resource versions including parent changes. Baseline defaults are 30 seconds for standard sessions and 120 seconds for guests. Invalidate matching keys centrally. Refetch active queries once per key and mark inactive queries stale. A 304 alone triggers no module fetch.

Event writes invalidate affected old and new ranges and upcoming lists. Announcement writes invalidate relevant feeds. Stop or location changes invalidate affected lists and details. Allow optimistic read markers and personal/local preferences with rollback. Wait for server success on creates, deletes and timetable uploads. Avoid automatic mutation retries.

## Isolation and failure

On logout or network, identity or permission change, suspend previous rendering immediately. Cancel outgoing work, retire the old scope, discard protected data and reset synchronization state. Ignore late responses using the scope generation. Establish authorized context before resolving sources and mounting new subscriptions. Retain global preferences across network switches. Never show private caches in guest or display sessions. Server authorization remains mandatory.

Initial load uses a structural skeleton. Refresh keeps authorized content visible. Distinguish empty, offline, stale, missing, denied and failed states. Show freshness when retaining data. Never present expired timetable entries as current. Clear denied content immediately. A missing source keeps its reference and offers selection when allowed.

Retry transient reads at most twice with jitter near 2 and 5 seconds. No automatic retry for 400, 403 or 404. Delegate 401 to authentication. Respect server delay on 429 and bound retries.

## Acceptance targets

Five Weather instances across two locations should issue two initial Weather reads per client, then two per aligned cycle. Repeated views of the same location share requests while retaining independent presentation. No extra data reads for resizing, styling, local pagination or editor gestures. Settings use injected sample fixtures. Authorized picker metadata may load on demand. Verify hidden-tab resume, stale refresh, revoked access, logout and a slow response during a network switch.
