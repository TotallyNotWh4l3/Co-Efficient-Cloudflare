// Weather cache in D1 (`weather_cache`, one row per location) in front of Open-Meteo.
// Fresh = the DATA's own time is in the latest 15-minute slot, not the time we fetched it.
import { fetchWeather } from "./openMeteo.js";
import { formatWeather } from "./formatter.js";
import { now } from "../../lib/sync.js";

const SLOT_MS = 15 * 60_000;
// Open-Meteo publishes a little after the quarter hour, so a slot only counts from XX:01.
const SLOT_DELAY_MS = 60_000;
// If Open-Meteo is behind, don't ask again for the same location sooner than this.
const MIN_REFETCH_INTERVAL_MS = 45_000;
// A claim left behind by a crashed request expires after this.
const CLAIM_TIMEOUT_MS = 8_000;
// Per cron run, to stay inside the free plan's CPU and subrequest limits.
const MAX_REFRESH_PER_RUN = 5;

export const currentSlot = () =>
    new Date(Math.floor((Date.now() - SLOT_DELAY_MS) / SLOT_MS) * SLOT_MS).toISOString();

const isFresh = (row) => Boolean(row?.data_timestamp_utc) && row.data_timestamp_utc >= currentSlot();
const hasPayload = (row) => Boolean(row?.payload) && row.payload !== "{}";
const fetchedRecently = (row) =>
    Boolean(row?.fetched_at) && Date.now() - Date.parse(row.fetched_at) < MIN_REFETCH_INTERVAL_MS;

const readRow = (db, locationId) =>
    db
        .prepare("SELECT data_timestamp_utc, payload, fetched_at FROM weather_cache WHERE location_id = ?")
        .bind(locationId)
        .first();

/** Makes this caller the only one refetching the location. */
async function claim(db, locationId) {
    const result = await db
        .prepare(
            `INSERT INTO weather_cache (location_id, fetch_claimed_at) VALUES (?1, ?2)
             ON CONFLICT(location_id) DO UPDATE SET fetch_claimed_at = ?2
             WHERE fetch_claimed_at IS NULL OR fetch_claimed_at < ?3`,
        )
        .bind(locationId, now(), new Date(Date.now() - CLAIM_TIMEOUT_MS).toISOString())
        .run();
    return result.meta.changes === 1;
}

async function refetch(db, location) {
    const raw = await fetchWeather(Number(location.latitude), Number(location.longitude));
    const payload = formatWeather(raw);
    const offsetMs = (raw.utc_offset_seconds ?? 0) * 1000;
    const dataTimestamp = new Date(Date.parse(`${raw.current.time}Z`) - offsetMs).toISOString();

    // The coordinates condition drops the result if the location was moved while we were fetching.
    await db
        .prepare(
            `INSERT INTO weather_cache (location_id, weather_timestamp, data_timestamp_utc, payload, fetched_at, fetch_claimed_at)
             SELECT id, ?2, ?3, ?4, ?5, NULL FROM locations WHERE id = ?1 AND latitude = ?6 AND longitude = ?7
             ON CONFLICT(location_id) DO UPDATE SET
                 weather_timestamp = ?2, data_timestamp_utc = ?3, payload = ?4,
                 fetched_at = ?5, fetch_claimed_at = NULL`,
        )
        .bind(
            location.id,
            currentSlot(),
            dataTimestamp,
            JSON.stringify(payload),
            now(),
            location.latitude,
            location.longitude,
        )
        .run();

    return payload;
}

/** Releases the claim and records the attempt, so failures are throttled too. */
const recordFailure = (db, locationId) =>
    db
        .prepare("UPDATE weather_cache SET fetch_claimed_at = NULL, fetched_at = ? WHERE location_id = ?")
        .bind(now(), locationId)
        .run();

/** @param location a row of the `locations` table */
export async function getWeather(db, location) {
    const row = await readRow(db, location.id);
    const cached = hasPayload(row) ? JSON.parse(row.payload) : null;

    if (cached && (isFresh(row) || fetchedRecently(row))) return cached;

    const claimed = await claim(db, location.id);
    if (!claimed && cached) return cached;

    try {
        return await refetch(db, location);
    } catch (error) {
        if (claimed) await recordFailure(db, location.id);
        // Old data is better than none on a kiosk screen.
        if (cached) {
            console.error(`[weather] Serving old data for ${location.id}:`, error.message);
            return cached;
        }
        throw error;
    }
}

/**
 * Cron pass: refresh locations that are already cached (someone has viewed them) and are behind,
 * least recently tried first. Anything left over is picked up by the next run.
 */
export async function refreshStaleWeather(db) {
    const { results } = await db
        .prepare(
            `SELECT l.id, l.latitude, l.longitude FROM weather_cache w
             JOIN locations l ON l.id = w.location_id
             WHERE w.data_timestamp_utc IS NULL OR w.data_timestamp_utc < ?
             ORDER BY w.fetched_at LIMIT ?`,
        )
        .bind(currentSlot(), MAX_REFRESH_PER_RUN)
        .all();

    // One at a time: a failure only affects its own location.
    for (const location of results) {
        try {
            if (!(await claim(db, location.id))) continue;
            await refetch(db, location);
        } catch (error) {
            console.error(`[weather] Refresh failed for ${location.id}:`, error.message);
            await recordFailure(db, location.id);
        }
    }
}
