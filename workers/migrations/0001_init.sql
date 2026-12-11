-- Co:Efficient on D1: first schema (WS8 step 1, includes the WS0 network columns).
-- All timestamps are ISO 8601 UTC strings. JSON columns are TEXT.

-- ---------- networks and users ----------
CREATE TABLE networks (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    parent_id   INTEGER REFERENCES networks(id) ON DELETE CASCADE,
    name        TEXT NOT NULL UNIQUE,
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE users (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    username       TEXT NOT NULL UNIQUE,
    password_hash  TEXT NOT NULL,
    display_name   TEXT,
    icon_key       TEXT,                          -- R2 object key
    is_admin       INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0,1)),
    token_version  INTEGER NOT NULL DEFAULT 0,    -- bump to sign a user out everywhere
    created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE user_networks (
    user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    network_id       INTEGER NOT NULL REFERENCES networks(id) ON DELETE CASCADE,
    role             TEXT NOT NULL CHECK (role IN ('moderator','manager','user','guest')),
    moderator_since  TEXT,
    PRIMARY KEY (user_id, network_id)
);
CREATE INDEX idx_user_networks_network ON user_networks(network_id);

-- ---------- themes, locations, settings, layouts ----------
CREATE TABLE themes (
    id          TEXT PRIMARY KEY,
    network_id  INTEGER NOT NULL REFERENCES networks(id) ON DELETE CASCADE,
    owner_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    scope       TEXT NOT NULL CHECK (scope IN ('network','private')),
    name        TEXT NOT NULL,
    built_in    INTEGER NOT NULL DEFAULT 0,
    based_on    TEXT,
    appearance  TEXT NOT NULL,
    created_at  TEXT NOT NULL
);
CREATE INDEX idx_themes_network ON themes(network_id);

CREATE TABLE locations (
    id          TEXT PRIMARY KEY,
    network_id  INTEGER NOT NULL REFERENCES networks(id) ON DELETE CASCADE,
    owner_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    scope       TEXT NOT NULL CHECK (scope IN ('network','private')),
    name        TEXT NOT NULL,
    latitude    REAL NOT NULL,
    longitude   REAL NOT NULL,
    timezone    TEXT NOT NULL DEFAULT 'Asia/Tokyo',
    built_in    INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_locations_shared_name ON locations(network_id, name) WHERE scope = 'network';
CREATE UNIQUE INDEX idx_locations_private_name ON locations(network_id, owner_id, name) WHERE scope = 'private';

-- Per user (all networks)
CREATE TABLE user_settings (
    user_id     INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    language    TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en','ja')),
    data        TEXT NOT NULL DEFAULT '{}',
    updated_at  TEXT NOT NULL
);

-- Per user per network
CREATE TABLE user_network_settings (
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    network_id   INTEGER NOT NULL REFERENCES networks(id) ON DELETE CASCADE,
    theme_id     TEXT REFERENCES themes(id) ON DELETE SET NULL,
    location_id  TEXT REFERENCES locations(id) ON DELETE SET NULL,
    updated_at   TEXT NOT NULL,
    PRIMARY KEY (user_id, network_id)
);

-- One row per dashboard. data = { columns, rows, gap, padding, modules[] } (today's shape).
CREATE TABLE layouts (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    network_id  INTEGER NOT NULL REFERENCES networks(id) ON DELETE CASCADE,
    device      TEXT NOT NULL DEFAULT 'desktop' CHECK (device IN ('desktop','phone')),
    name        TEXT NOT NULL DEFAULT 'Main Dashboard',
    is_active   INTEGER NOT NULL DEFAULT 1,
    data        TEXT NOT NULL,
    version     INTEGER NOT NULL DEFAULT 1,     -- reject a save if this moved
    updated_at  TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_layouts_active ON layouts(user_id, network_id, device) WHERE is_active = 1;

-- ---------- weather ----------
CREATE TABLE weather_cache (
    location_id         TEXT PRIMARY KEY REFERENCES locations(id) ON DELETE CASCADE,
    weather_timestamp   TEXT NOT NULL DEFAULT '',
    data_timestamp_utc  TEXT,
    payload             TEXT NOT NULL DEFAULT '{}',
    fetched_at          TEXT,
    fetch_claimed_at    TEXT
);

CREATE TABLE network_weather_settings (
    network_id  INTEGER PRIMARY KEY REFERENCES networks(id) ON DELETE CASCADE,
    data        TEXT NOT NULL DEFAULT '{}',
    updated_at  TEXT NOT NULL
);

-- ---------- announcements ----------
CREATE TABLE announcements (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    network_id     INTEGER NOT NULL REFERENCES networks(id) ON DELETE CASCADE,
    title          TEXT NOT NULL,
    title_ja       TEXT NOT NULL,
    content        TEXT NOT NULL,
    content_ja     TEXT NOT NULL,
    categories     TEXT NOT NULL DEFAULT '["general"]',
    is_pinned      INTEGER NOT NULL DEFAULT 0,
    guest_visible  INTEGER NOT NULL DEFAULT 0,
    author_id      INTEGER REFERENCES users(id) ON DELETE SET NULL,
    author         TEXT NOT NULL,
    author_role    TEXT NOT NULL,
    is_edited      INTEGER NOT NULL DEFAULT 0,
    is_deleted     INTEGER NOT NULL DEFAULT 0,
    deleted_at     TEXT,
    is_archived    INTEGER NOT NULL DEFAULT 0,
    archived_at    TEXT,
    created_at     TEXT NOT NULL,
    updated_at     TEXT NOT NULL
);
CREATE INDEX idx_announcements_list ON announcements(network_id, is_deleted, is_archived, is_pinned, created_at);

CREATE TABLE announcement_logs (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    announcement_id  INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
    action           TEXT NOT NULL,
    actor            TEXT NOT NULL,   -- JSON { id, name, role }
    before           TEXT,
    after            TEXT,
    created_at       TEXT NOT NULL
);
CREATE INDEX idx_announcement_logs ON announcement_logs(announcement_id, created_at);

CREATE TABLE announcement_reads (
    user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    announcement_id  INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
    read_at          TEXT NOT NULL,
    PRIMARY KEY (user_id, announcement_id)
);

-- ---------- schedule ----------
CREATE TABLE schedule_items (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    network_id     INTEGER NOT NULL REFERENCES networks(id) ON DELETE CASCADE,
    title          TEXT NOT NULL,
    subtitle       TEXT,
    description    TEXT,
    event_date     TEXT NOT NULL,
    event_time     TEXT NOT NULL,
    end_date       TEXT NOT NULL,
    end_time       TEXT NOT NULL,
    tags           TEXT NOT NULL DEFAULT '[]',
    guest_visible  INTEGER NOT NULL DEFAULT 0,
    author_id      INTEGER REFERENCES users(id) ON DELETE SET NULL,
    author         TEXT NOT NULL,
    author_role    TEXT NOT NULL,
    is_edited      INTEGER NOT NULL DEFAULT 0,
    is_deleted     INTEGER NOT NULL DEFAULT 0,
    deleted_at     TEXT,
    created_at     TEXT NOT NULL,
    updated_at     TEXT NOT NULL
);
CREATE INDEX idx_schedule_dates ON schedule_items(network_id, is_deleted, event_date, event_time);

CREATE TABLE schedule_tags (
    network_id  INTEGER NOT NULL REFERENCES networks(id) ON DELETE CASCADE,
    id          TEXT NOT NULL,
    color       TEXT NOT NULL,
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    PRIMARY KEY (network_id, id)
);

-- ---------- sync, sessions, audit ----------
CREATE TABLE sync_versions (
    network_id  INTEGER NOT NULL REFERENCES networks(id) ON DELETE CASCADE,
    resource    TEXT NOT NULL,
    version     INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (network_id, resource)
);

CREATE TABLE guest_sessions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    network_id  INTEGER NOT NULL REFERENCES networks(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    code_hash   TEXT NOT NULL UNIQUE,
    config      TEXT NOT NULL DEFAULT '{}',
    created_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at  TEXT NOT NULL,
    expires_at  TEXT,
    revoked_at  TEXT
);

CREATE TABLE display_sessions (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    network_id    INTEGER NOT NULL REFERENCES networks(id) ON DELETE CASCADE,
    name          TEXT NOT NULL,
    token_hash    TEXT NOT NULL UNIQUE,
    config        TEXT NOT NULL DEFAULT '{}',
    approved_by   INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at    TEXT NOT NULL,
    last_seen_at  TEXT,
    revoked_at    TEXT
);

CREATE TABLE audit_log (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    network_id  INTEGER REFERENCES networks(id) ON DELETE SET NULL,
    actor_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    action      TEXT NOT NULL,
    detail      TEXT,
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_audit_log_created ON audit_log(created_at);

INSERT INTO networks (id, name) VALUES (1, 'Default');