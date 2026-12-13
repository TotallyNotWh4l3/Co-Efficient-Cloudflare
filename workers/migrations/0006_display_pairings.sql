-- A screen that asked to be paired and is waiting for an Administrator or Moderator to approve its code.
-- On approval the row is replaced by a display_sessions row that keeps the same secret_hash as its token_hash.
CREATE TABLE display_pairings (
    code         TEXT PRIMARY KEY,           -- 8 characters, shown to the approver as XXXX-XXXX
    secret_hash  TEXT NOT NULL UNIQUE,       -- SHA-256 of the screen's secret
    created_at   TEXT NOT NULL,
    expires_at   TEXT NOT NULL
);
