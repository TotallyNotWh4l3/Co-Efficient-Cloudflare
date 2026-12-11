import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { bodyLimit } from "hono/body-limit";
import auth from "./modules/auth/routes.js";

const app = new Hono().basePath("/api");

app.use(secureHeaders({ crossOriginResourcePolicy: "cross-origin" }));

// Only needed in development; when deployed the frontend is same-origin.
app.use((c, next) => {
    const origins = (c.env.ALLOWED_ORIGINS ?? "").split(",").filter(Boolean);
    return cors({ origin: origins, maxAge: 7200 })(c, next);
});
app.use(bodyLimit({ maxSize: 100 * 1024 }));

// Unauthenticated and uncached: the clock must work on the login screen too.
app.get("/time", (c) => {
    c.header("Cache-Control", "no-store");
    return c.json({ now: Date.now() });
});

app.route("/auth", auth);

app.notFound((c) => c.json({ message: "Not found." }, 404));
app.onError((error, c) => {
    console.error(error);
    return c.json({ message: "Internal server error." }, 500);
});

export default app;
