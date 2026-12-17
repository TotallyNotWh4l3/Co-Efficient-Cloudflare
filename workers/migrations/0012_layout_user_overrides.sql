-- Presentation is personal even for a network-shared layout.
CREATE TABLE user_layout_presentation (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    layout_id TEXT NOT NULL REFERENCES layout_resources(id) ON DELETE CASCADE,
    gap INTEGER NOT NULL CHECK (gap BETWEEN 0 AND 200),
    padding INTEGER NOT NULL CHECK (padding BETWEEN 0 AND 200),
    PRIMARY KEY (user_id, layout_id)
);

-- Live module controls must not mutate a shared definition. Network-local choices
-- (such as a weather location) must never replace the global definition.
CREATE TABLE user_layout_module_settings (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    network_id INTEGER NOT NULL REFERENCES networks(id) ON DELETE CASCADE,
    layout_id TEXT NOT NULL REFERENCES layout_resources(id) ON DELETE CASCADE,
    module_id TEXT NOT NULL,
    setting_key TEXT NOT NULL,
    value TEXT NOT NULL CHECK (json_valid(value)),
    PRIMARY KEY (user_id, network_id, layout_id, module_id, setting_key)
);
