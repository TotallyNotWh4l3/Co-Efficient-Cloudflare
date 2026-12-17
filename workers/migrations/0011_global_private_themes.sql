-- Private themes are anchored to the protected default network only for the legacy NOT NULL foreign key.
-- Visibility is owner-based; network 1 cannot be removed through the network API.
UPDATE themes SET network_id = 1 WHERE scope = 'private';
