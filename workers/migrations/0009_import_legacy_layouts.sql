-- Preserve every legacy dashboard, including inactive dashboards and original JSON.
-- Geometry conversion is deferred to the API so oversized layouts can be handled explicitly.
INSERT INTO layout_resources (id, owner_id, network_id, scope, device, name, data, version, updated_at)
SELECT 'legacy-' || l.id, l.user_id, NULL, 'private', l.device,
       substr(COALESCE(NULLIF(trim(l.name), ''), 'Main Dashboard') || ' (' || n.name || ')', 1, 100),
       l.data, l.version, l.updated_at
FROM layouts l JOIN networks n ON n.id = l.network_id;

-- Select the most recently updated active dashboard per user and device.
INSERT INTO user_layout_preferences (user_id, device, layout_id, updated_at)
SELECT user_id, device, 'legacy-' || id, updated_at
FROM (
    SELECT l.*, row_number() OVER (
        PARTITION BY user_id, device ORDER BY updated_at DESC, id DESC
    ) AS preference_rank
    FROM layouts l WHERE is_active = 1
) WHERE preference_rank = 1;
