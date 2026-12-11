-- One row per station or bus stop, per network. data = the stop object of the v2 timetable JSON.
CREATE TABLE transit_stops (
    network_id  INTEGER NOT NULL REFERENCES networks(id) ON DELETE CASCADE,
    id          TEXT NOT NULL,
    data        TEXT NOT NULL,
    updated_at  TEXT NOT NULL,
    PRIMARY KEY (network_id, id)
);
