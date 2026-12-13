-- Integrity rules that 0001 only described in comments.

-- A Moderator always has a start date (it decides seniority).
UPDATE user_networks SET moderator_since = strftime('%Y-%m-%dT%H:%M:%fZ','now')
WHERE role = 'moderator' AND moderator_since IS NULL;

CREATE TRIGGER user_networks_moderator_since_insert
BEFORE INSERT ON user_networks
WHEN NEW.role = 'moderator' AND NEW.moderator_since IS NULL
BEGIN
    SELECT RAISE(ABORT, 'moderator_since is required for moderators');
END;

CREATE TRIGGER user_networks_moderator_since_update
BEFORE UPDATE ON user_networks
WHEN NEW.role = 'moderator' AND NEW.moderator_since IS NULL
BEGIN
    SELECT RAISE(ABORT, 'moderator_since is required for moderators');
END;

-- Sub-networks are one level deep.
CREATE TRIGGER networks_one_level_insert
BEFORE INSERT ON networks
WHEN NEW.parent_id IS NOT NULL AND (SELECT parent_id FROM networks WHERE id = NEW.parent_id) IS NOT NULL
BEGIN
    SELECT RAISE(ABORT, 'sub-networks cannot have sub-networks');
END;

CREATE TRIGGER networks_one_level_update
BEFORE UPDATE OF parent_id ON networks
WHEN NEW.parent_id IS NOT NULL AND (
    (SELECT parent_id FROM networks WHERE id = NEW.parent_id) IS NOT NULL
    OR EXISTS (SELECT 1 FROM networks WHERE parent_id = NEW.id)
)
BEGIN
    SELECT RAISE(ABORT, 'sub-networks cannot have sub-networks');
END;
