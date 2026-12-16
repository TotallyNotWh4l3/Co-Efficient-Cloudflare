# Logical data model (D1)

Source of truth: `workers/migrations/`. Times are ISO 8601 UTC strings; JSON is stored as TEXT.

```mermaid
erDiagram
    networks ||--o{ networks : "sub-network (one level)"
    networks ||--o{ user_networks : has
    users ||--o{ user_networks : joins
    users ||--o| user_settings : has
    users ||--o{ user_network_settings : has
    users ||--o{ layouts : owns
    networks ||--o{ layouts : scopes
    networks ||--o{ themes : owns
    networks ||--o{ locations : owns
    locations ||--o| weather_cache : cached
    networks ||--o{ announcements : has
    announcements ||--o{ announcement_logs : history
    announcements ||--o{ announcement_reads : read_by
    networks ||--o{ schedule_items : has
    networks ||--o{ schedule_tags : has
    networks ||--o{ transit_stops : has
    networks ||--o{ guest_sessions : issues
    networks ||--o{ display_sessions : pairs
    networks ||--o{ sync_versions : tracks
```

| Table | Purpose and key |
|---|---|
| `networks` | Name is unique. `parent_id` is set for sub-networks. Id 1 is `Default`. |
| `users` | `is_admin` is global. `token_version` signs a user out everywhere when raised. `icon_key` is an R2 key. |
| `user_networks` | Role per network: `moderator`, `manager`, `user`, `guest`. Moderators need `moderator_since`. |
| `user_settings` / `user_network_settings` | Language and global preferred theme per user / location per user per network. Legacy per-network theme values are used only for migration fallback. See HANDOFF decision 38. |
| `layouts` | One active row per user, network and device. `version` guards concurrent saves. See `LAYOUT_SPEC.md`. |
| `themes`, `locations` | `scope` is `network` or `private`. Private rows are deleted with their owner. |
| `weather_cache`, `network_weather_settings` | Cached forecast per location; weather options per network. |
| `announcements`, `announcement_logs`, `announcement_reads` | Soft delete and archive flags, edit history, read state. |
| `schedule_items`, `schedule_tags` | Events (soft delete) and tag colours, per network. |
| `transit_stops` | One row per stop per network; `data` is the v2 timetable stop object. |
| `guest_sessions`, `display_sessions`, `display_pairings` | Code and token hashes only; pairing rows are temporary. |
| `sync_versions` | Change counter per network and resource, used by `GET /api/sync`. |
| `audit_log` | Admin trail; entries older than 90 days are purged daily. |
