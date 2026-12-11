import { createMiddleware } from "hono/factory";
import { readToken } from "../lib/token.js";
import { resolveNetwork } from "../lib/access.js";

/** Sets c.get("user") and c.get("access") = { networkId, role }. */
export const authenticate = createMiddleware(async (c, next) => {
    const header = c.req.header("Authorization") ?? "";
    if (!header.startsWith("Bearer ")) {
        return c.json({ message: "Authorization header missing or malformed." }, 401);
    }

    const payload = await readToken(c.env, header.slice(7).trim());
    const user =
        payload &&
        (await c.env.DB.prepare(
            "SELECT id, username, display_name, is_admin, token_version FROM users WHERE id = ?",
        )
            .bind(Number(payload.sub))
            .first());

    if (!user || user.token_version !== payload.ver) {
        return c.json({ message: "Invalid or expired token." }, 401);
    }

    const access = await resolveNetwork(c.env.DB, user, c.req.header("X-Network-Id"));
    if (!access) return c.json({ message: "You do not have access to this network." }, 403);

    c.set("user", user);
    c.set("access", access);
    await next();
});
