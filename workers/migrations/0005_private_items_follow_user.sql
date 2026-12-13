-- Private themes and locations are deleted with their owner (they would otherwise stay as invisible rows).

-- Rows already orphaned by earlier deletions.
DELETE FROM themes WHERE scope = 'private' AND owner_id IS NULL;
DELETE FROM locations WHERE scope = 'private' AND owner_id IS NULL;

CREATE TRIGGER users_delete_private_items
BEFORE DELETE ON users
BEGIN
    DELETE FROM themes WHERE scope = 'private' AND owner_id = OLD.id;
    DELETE FROM locations WHERE scope = 'private' AND owner_id = OLD.id;
END;
