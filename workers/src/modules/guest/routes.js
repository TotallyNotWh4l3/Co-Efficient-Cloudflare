// Guest sessions: temporary, read-only access for visitors and kiosks, without an account.
//   POST   /api/guest/login          { code }  -> { token, user, session }   (public; the QR link carries the code)
//   POST   /api/guest/refresh        a guest token -> a fresh token          (kiosks keep running 24/7)
//   GET    /api/guest/sessions       Moderator and above, in the active network
//   POST   /api/guest/sessions       { name, expiresInHours?, subNetworks? } -> the code is shown ONCE
//   DELETE /api/guest/sessions/:id   revokes it; the next request of every device on it is refused
// A session is checked in the database on every request (see middleware/authenticate.js).
import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/requireRole.js";
import { issueGuestToken } from "../../lib/token.js";
import { audit } from "../../lib/audit.js";
import { readLayout } from "../../lib/screenLayout.js";
import { now } from "../../lib/sync.js";

const MAX_ACTIVE_PER_NETWORK = 20;
const MAX_HOURS = 24 * 365;

const guest = new Hono();

const toBase64Url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function hashCode(code) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const isActive = (row, stamp) => !row.revoked_at && (!row.expires_at || row.expires_at > stamp);
const guestUser = { id: 0, username: "guest", displayName: "Guest", role: "guest", kind: "guest" };

// ---------- public: exchange the code from the QR link for a token ----------

guest.post("/login", async (c) => {
    const ip = c.req.header("CF-Connecting-IP") ?? "local";
    if (!(await c.env.LOGIN_IP_LIMITER.limit({ key: `guest|${ip}` })).success) {
        return c.json({ message: "Too many attempts. Please wait a minute and try again." }, 429);
    }
    const code = (await c.req.json().catch(() => null))?.code;
    if (typeof code !== "string" || code.length < 16 || code.length > 100) {
        return c.json({ message: "This guest link is not valid." }, 400);
    }

    const session = await c.env.DB.prepare("SELECT * FROM guest_sessions WHERE code_hash = ?").bind(await hashCode(code)).first();
    // The same answer for unknown, revoked and expired codes.
    if (!session || !isActive(session, now())) return c.json({ message: "This guest link is not valid." }, 401);

    return c.json({
        token: await issueGuestToken(c.env, session),
        user: { ...guestUser, networkId: session.network_id },
        session: { name: session.name, expiresAt: session.expires_at },
    });
});

// ---------- everything below needs a token ----------

guest.use(authenticate);

guest.post("/refresh", async (c) => {
    const access = c.get("access");
    if (!access.session) return c.json({ message: "Only a guest session can be refreshed." }, 403);
    const session = await c.env.DB.prepare("SELECT * FROM guest_sessions WHERE id = ?").bind(access.session.id).first();
    return c.json({ token: await issueGuestToken(c.env, session) });
});

const toClient = (row, stamp) => ({
    id: row.id,
    name: row.name,
    config: (({ layout, ...rest }) => rest)(JSON.parse(row.config)),
    hasLayout: Boolean(JSON.parse(row.config).layout),
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
    active: isActive(row, stamp),
});

guest.get("/sessions", requireRole("moderator"), async (c) => {
    const { results } = await c.env.DB.prepare("SELECT * FROM guest_sessions WHERE network_id = ? ORDER BY id DESC LIMIT 100")
        .bind(c.get("access").networkId)
        .all();
    const stamp = now();
    return c.json(results.map((row) => toClient(row, stamp)));
});

guest.post("/sessions", requireRole("moderator"), async (c) => {
    const user = c.get("user");
    const { networkId } = c.get("access");
    const body = (await c.req.json().catch(() => null)) ?? {};

    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 100) return c.json({ message: "Name must be 1 to 100 characters." }, 400);

    // No expiry means a 24/7 session (for example a lobby screen anyone may open).
    const hours = body.expiresInHours ?? null;
    if (hours !== null && !(Number.isFinite(hours) && hours > 0 && hours <= MAX_HOURS)) {
        return c.json({ message: `expiresInHours must be between 0 and ${MAX_HOURS}.` }, 400);
    }

    // Sub-networks are included only when chosen on purpose, and never in a 24/7 session.
    const subNetworks = body.subNetworks ?? [];
    if (!Array.isArray(subNetworks) || !subNetworks.every(Number.isInteger)) {
        return c.json({ message: "subNetworks must be a list of network ids." }, 400);
    }
    if (subNetworks.length > 0) {
        if (hours === null) return c.json({ message: "A 24/7 session can't include sub-networks." }, 400);
        const { results } = await c.env.DB.prepare(
            `SELECT id FROM networks WHERE parent_id = ? AND id IN (${subNetworks.map(() => "?").join(",")})`,
        )
            .bind(networkId, ...subNetworks)
            .all();
        if (results.length !== new Set(subNetworks).size) {
            return c.json({ message: "Only sub-networks of this network can be included." }, 400);
        }
    }

    // Optional fixed layout for this session: "mine" (copy the caller's) or a layout object.
    const { layout, error } = await readLayout(c.env.DB, user, networkId, body.layout);
    if (error) return c.json({ message: error }, 400);

    const stamp = now();
    const active = await c.env.DB.prepare(
        "SELECT COUNT(*) AS n FROM guest_sessions WHERE network_id = ? AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > ?)",
    )
        .bind(networkId, stamp)
        .first();
    if (active.n >= MAX_ACTIVE_PER_NETWORK) {
        return c.json({ message: `At most ${MAX_ACTIVE_PER_NETWORK} guest sessions can be active. Revoke one first.` }, 409);
    }

    const code = toBase64Url(crypto.getRandomValues(new Uint8Array(24)));
    const expiresAt = hours === null ? null : new Date(Date.now() + hours * 3_600_000).toISOString();
    const config = JSON.stringify({ subNetworks: [...new Set(subNetworks)], ...(layout ? { layout } : {}) });

    const [created] = await c.env.DB.batch([
        c.env.DB.prepare(
            `INSERT INTO guest_sessions (network_id, name, code_hash, config, created_by, created_at, expires_at)
             VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *`,
        ).bind(networkId, name, await hashCode(code), config, user.id, stamp, expiresAt),
        // Never log the code.
        audit(c.env.DB, { networkId, actorId: user.id, action: "guest.create", detail: { name, expiresAt } }),
    ]);
    // The code is not stored in readable form, so this is the only time it can be shown (for the QR code).
    return c.json({ ...toClient(created.results[0], stamp), code }, 201);
});

guest.delete("/sessions/:id", requireRole("moderator"), async (c) => {
    const { networkId } = c.get("access");
    const id = Number(c.req.param("id"));
    const [revoked] = await c.env.DB.batch([
        c.env.DB.prepare(
            "UPDATE guest_sessions SET revoked_at = ? WHERE id = ? AND network_id = ? AND revoked_at IS NULL RETURNING name",
        ).bind(now(), id, networkId),
        audit(c.env.DB, { networkId, actorId: c.get("user").id, action: "guest.revoke", detail: { id } }),
    ]);
    return revoked.results.length ? c.json({ message: "Guest session revoked." }) : c.json({ message: "Guest session not found." }, 404);
});

export default guest;
