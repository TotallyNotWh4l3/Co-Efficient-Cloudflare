CREATE TABLE user_settings_expanded (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    language TEXT NOT NULL DEFAULT 'en'
        CHECK (language IN ('en','ja','de','es','fr','it','ko','pt')),
    data TEXT NOT NULL DEFAULT '{}',
    updated_at TEXT NOT NULL
);

INSERT INTO user_settings_expanded (user_id, language, data, updated_at)
SELECT user_id, language, data, updated_at FROM user_settings;

DROP TABLE user_settings;
ALTER TABLE user_settings_expanded RENAME TO user_settings;
