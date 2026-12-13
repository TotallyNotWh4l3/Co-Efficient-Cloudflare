import { createMiddleware } from "hono/factory";
import { readToken } from "../lib/token.js";
import { resolveNetwork } from "../lib/access.js";

/**
 * A guest session token: no user row. The session is looked up on every request, so revoking
 * or expiring it takes effect at once. The network may be the session's or one of its chosen sub-networks.
 */
async function authenticateGuest(c, next, payload) {
    const session = await c.env.DB.prepare(
        "SELECT id, network_id, config, expires_at, revoked_at FROM guest_sessions WHERE id = ?",
    )
        .bind(Number(payload.gs))
        .first();
    if (!session || session.revoked_at || (session.expires_at && session.expires_at <= new Date().toISOString())) {
        return c.json({ message: "Invalid or expired token." }, 401);
    }

    const allowed = [session.network_id, ...(JSON.parse(session.config).subNetworks ?? [])];
    const asked = c.req.header("X-Network-Id");
    const networkId = asked === undefined ? session.network_id : Number(asked);
    if (!allowed.includes(networkId)) return c.json({ message: "You do not have access to this network." }, 403);

    c.set("user", { id: 0, username: "guest", display_name: "Guest", is_admin: 0, token_version: 0 });
    c.set("access", { networkId, role: "guest", session: { id: session.id } }); // `session` marks a guest session
    await next();
}

/** Sets c.get("user") and c.get("access") = { networkId, role } (plus `session` for a guest session). */
export const authenticate = createMiddleware(async (c, next) => {
    const header = c.req.header("Authorization") ?? "";
    if (!header.startsWith("Bearer ")) {
        return c.json({ message: "Authorization header missing or malformed." }, 401);
    }

    const payload = await readToken(c.env, header.slice(7).trim());
    if (payload?.gs !== undefined) return authenticateGuest(c, next, payload);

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
