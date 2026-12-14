import { createMiddleware } from "hono/factory";
import { readToken } from "../lib/token.js";
import { resolveNetwork } from "../lib/access.js";
import { sha256Hex } from "../lib/hash.js";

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

<<<<<<< HEAD
    // Counted per session and address. Visitors on one Wi-Fi share an address, so the limit is generous.
    const ip = c.req.header("CF-Connecting-IP") ?? "local";
    if (!(await c.env.GUEST_LIMITER.limit({ key: `${session.id}|${ip}` })).success) {
=======
    // Guests are anonymous, so they get a request limit of their own (per session and IP).
    // Optional chaining: a deploy that does not have the binding yet still works.
    const ip = c.req.header("CF-Connecting-IP") ?? "unknown";
    const limited = await c.env.GUEST_LIMITER?.limit({ key: `${session.id}|${ip}` });
    if (limited && !limited.success) {
>>>>>>> 8617622f52573930d5d24700986b6f5debb17612
        return c.json({ message: "Too many requests. Please wait a minute and try again." }, 429);
    }

    const config = JSON.parse(session.config);
    const allowed = [session.network_id, ...(config.subNetworks ?? [])];
    const asked = c.req.header("X-Network-Id");
    const networkId = asked === undefined ? session.network_id : Number(asked);
    if (!allowed.includes(networkId)) return c.json({ message: "You do not have access to this network." }, 403);

    c.set("user", { id: 0, username: "guest", display_name: "Guest", is_admin: 0, token_version: 0 });
    c.set("access", { networkId, role: "guest", session: { id: session.id, layout: config.layout ?? null } }); // `session` marks a guest session
    await next();
}

/**
 * A display (screen) token: "ds_..." issued by POST /api/display/pair and approved by an Administrator
 * or Moderator. Read-only like a guest, but it sees internal items (no `session` marker), and it is
 * looked up on every request so revoking works at once.
 */
async function authenticateDisplay(c, next, token) {
    const session = await c.env.DB.prepare(
        "SELECT id, network_id, name, config, revoked_at FROM display_sessions WHERE token_hash = ?",
    )
        .bind(await sha256Hex(token))
        .first();
    if (!session || session.revoked_at) return c.json({ message: "Invalid or expired token." }, 401);

    const config = JSON.parse(session.config);
    const allowed = [session.network_id, ...(config.subNetworks ?? [])];
    const asked = c.req.header("X-Network-Id");
    const networkId = asked === undefined ? session.network_id : Number(asked);
    if (!allowed.includes(networkId)) return c.json({ message: "You do not have access to this network." }, 403);

    // "Last seen" at most every 5 minutes, so a screen does not write on every poll.
    const stamp = new Date().toISOString();
    await c.env.DB.prepare(
        "UPDATE display_sessions SET last_seen_at = ?1 WHERE id = ?2 AND (last_seen_at IS NULL OR last_seen_at < ?3)",
    )
        .bind(stamp, session.id, new Date(Date.now() - 5 * 60_000).toISOString())
        .run();

    c.set("user", { id: 0, username: "display", display_name: session.name, is_admin: 0, token_version: 0 });
    c.set("access", { networkId, role: "guest", display: { id: session.id, layout: config.layout ?? null } });
    await next();
}

/** Sets c.get("user") and c.get("access") = { networkId, role } (plus `session` for a guest session). */
export const authenticate = createMiddleware(async (c, next) => {
    const header = c.req.header("Authorization") ?? "";
    if (!header.startsWith("Bearer ")) {
        return c.json({ message: "Authorization header missing or malformed." }, 401);
    }

    const bearer = header.slice(7).trim();
    if (bearer.startsWith("ds_")) return authenticateDisplay(c, next, bearer);

    const payload = await readToken(c.env, bearer);
    if (payload?.gs !== undefined) return authenticateGuest(c, next, payload);

    const user =
        payload &&
        (await c.env.DB.prepare(
            "SELECT id, username, display_name, icon_key, is_admin, token_version FROM users WHERE id = ?",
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
