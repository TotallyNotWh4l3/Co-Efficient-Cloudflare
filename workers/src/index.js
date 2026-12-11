import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { bodyLimit } from "hono/body-limit";
import auth from "./modules/auth/routes.js";
import users from "./modules/users/routes.js";
import settings from "./modules/settings/routes.js";
import themes from "./modules/themes/routes.js";
import locations from "./modules/locations/routes.js";
import dashboard from "./modules/dashboard/routes.js";
import sync from "./modules/sync/routes.js";
import weather from "./modules/weather/routes.js";
import { refreshStaleWeather } from "./modules/weather/service.js";
import announcements from "./modules/announcements/routes.js";
import { archiveStale } from "./modules/announcements/store.js";
import schedule from "./modules/schedule/routes.js";
import transit from "./modules/transit/routes.js";
import geocoding from "./modules/geocoding/routes.js";

const app = new Hono().basePath("/api");

app.use(secureHeaders({ crossOriginResourcePolicy: "cross-origin" }));

// Only needed in development; when deployed the frontend is same-origin.
app.use((c, next) => {
    const origins = (c.env.ALLOWED_ORIGINS ?? "").split(",").filter(Boolean);
    return cors({ origin: origins, exposeHeaders: ["ETag"], maxAge: 7200 })(c, next);
});
// Timetable uploads are bigger than everything else.
const smallBody = bodyLimit({ maxSize: 100 * 1024 });
const timetableBody = bodyLimit({ maxSize: 512 * 1024 });
app.use((c, next) => (c.req.path.startsWith("/api/transit/") ? timetableBody : smallBody)(c, next));

// Unauthenticated and uncached: the clock must work on the login screen too.
app.get("/time", (c) => {
    c.header("Cache-Control", "no-store");
    return c.json({ now: Date.now() });
});

app.route("/auth", auth);
app.route("/users", users);
app.route("/settings", settings);
app.route("/themes", themes);
app.route("/locations", locations);
app.route("/dashboard", dashboard);
app.route("/sync", sync);
app.route("/weather", weather);
app.route("/announcements", announcements);
app.route("/schedule", schedule);
app.route("/transit", transit);
app.route("/geocoding", geocoding);

app.notFound((c) => c.json({ message: "Not found." }, 404));
app.onError((error, c) => {
    console.error(error);
    return c.json({ message: "Internal server error." }, 500);
});

export default {
    fetch: app.fetch,
    // Cron trigger, see wrangler.jsonc.
    scheduled(event, env, ctx) {
        ctx.waitUntil(refreshStaleWeather(env.DB));
        // Once an hour is enough for auto-archiving.
        if (new Date(event.scheduledTime).getUTCMinutes() === 1) ctx.waitUntil(archiveStale(env.DB));
    },
};
