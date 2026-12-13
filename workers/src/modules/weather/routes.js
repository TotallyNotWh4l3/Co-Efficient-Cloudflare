// GET /api/weather?locationId=
// Without a usable locationId: the user's saved location, then the built-in one, then any.
import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { visibleWhere } from "../../lib/visibility.js";
import { getWeather } from "./service.js";

const weather = new Hono();
weather.use(authenticate);

weather.get("/", async (c) => {
    const user = c.get("user");
    const access = c.get("access");
    const where = await visibleWhere(c.env.DB, user, access);

    const saved = await c.env.DB.prepare(
        "SELECT location_id FROM user_network_settings WHERE user_id = ? AND network_id = ?",
    )
        .bind(user.id, access.networkId)
        .first();

    // Only locations this user may see are candidates, whatever id was asked for.
    const location = await c.env.DB.prepare(
        `SELECT * FROM locations WHERE ${where.sql}
         ORDER BY id = ? DESC, id = ? DESC, built_in DESC, name LIMIT 1`,
    )
        .bind(...where.binds, c.req.query("locationId") ?? "", saved?.location_id ?? "")
        .first();

    if (!location) return c.json({ message: "No location found for user." }, 404);

    let data;
    try {
        data = await getWeather(c.env.DB, location);
    } catch (error) {
        console.error("[weather]", error.message);
        return c.json({ message: "Weather is unavailable right now." }, 502);
    }

    const place = { ...data.location, id: location.id, name: location.name };
    if (access.session) {
        // A guest session never gets exact coordinates.
        delete place.latitude;
        delete place.longitude;
    }
    return c.json({ ...data, location: place });
});

export default weather;
