-- Phase 7 foundation. Legacy layouts remain intact until the API cutover.
CREATE TABLE layout_resources (
    id TEXT PRIMARY KEY,
    owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    network_id INTEGER REFERENCES networks(id) ON DELETE CASCADE,
    scope TEXT NOT NULL CHECK (scope IN ('preset','private','network')),
    device TEXT NOT NULL DEFAULT 'desktop' CHECK (device IN ('desktop','phone')),
    name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
    data TEXT NOT NULL CHECK (json_valid(data)),
    version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
    updated_at TEXT NOT NULL,
    CHECK ((scope = 'preset' AND owner_id IS NULL AND network_id IS NULL)
        OR (scope = 'private' AND owner_id IS NOT NULL AND network_id IS NULL)
        OR (scope = 'network' AND network_id IS NOT NULL))
);
CREATE INDEX idx_layout_resources_owner ON layout_resources(owner_id, device) WHERE scope = 'private';
CREATE INDEX idx_layout_resources_network ON layout_resources(network_id, device) WHERE scope = 'network';
CREATE TABLE user_layout_preferences (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    device TEXT NOT NULL CHECK (device IN ('desktop','phone')),
    layout_id TEXT REFERENCES layout_resources(id) ON DELETE SET NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, device)
);

CREATE TRIGGER delete_private_layouts BEFORE DELETE ON users
BEGIN
    DELETE FROM layout_resources WHERE scope = 'private' AND owner_id = OLD.id;
END;
