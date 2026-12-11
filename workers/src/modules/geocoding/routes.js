// Place search (Open-Meteo) and reverse lookup (Nominatim), used when adding locations.
import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/requireRole.js";
import { forwardGeocode, reverseGeocode } from "./service.js";

const geocoding = new Hono();
geocoding.use(authenticate, requireRole("user"), async (c, next) => {
    const { success } = await c.env.GEOCODE_LIMITER.limit({ key: String(c.get("user").id) });
    if (!success) return c.json({ message: "Too many requests. Please wait a minute." }, 429);
    await next();
});

geocoding.get("/search", async (c) => {
    const query = c.req.query("q")?.trim();
    if (!query || query.length > 100) {
        return c.json({ message: "Query parameter 'q' is required (max 100)." }, 400);
    }
    try {
        return c.json(await forwardGeocode(query));
    } catch (error) {
        console.error("[geocoding]", error.message);
        return c.json({ message: "Geocoding search failed." }, 502);
    }
});

geocoding.get("/reverse", async (c) => {
    const { lat, lon } = c.req.query();
    const latitude = Number(lat);
    const longitude = Number(lon);
    if (!lat || !lon || !(Math.abs(latitude) <= 90) || !(Math.abs(longitude) <= 180)) {
        return c.json({ message: "Valid 'lat' and 'lon' query params are required." }, 400);
    }
    try {
        return c.json({ name: await reverseGeocode(latitude, longitude) });
    } catch (error) {
        console.error("[geocoding]", error.message);
        return c.json({ message: "Reverse geocoding failed." }, 502);
    }
});

export default geocoding;
