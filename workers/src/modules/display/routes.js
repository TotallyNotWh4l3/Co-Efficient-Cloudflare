// Display sessions: the organization's own screens. Read-only, revocable one by one, and (unlike
// guest sessions) they see internal items. Pairing, with no password on the screen:
//   1. The screen calls POST /api/display/pair and shows the code. It keeps the returned token.
//   2. An Administrator or Moderator enters the code: POST /api/display/pair/approve { code, name, layout? }.
//   3. The screen polls GET /api/display/pair/status (token as Bearer) until it says "approved",
//      then uses the same token for every other request. Only its SHA-256 is stored.
import { Hono } from "hono";
import { authenticate } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/requireRole.js";
import { sha256Hex } from "../../lib/hash.js";
import { readLayout } from "../../lib/screenLayout.js";
import { audit } from "../../lib/audit.js";
import { bumpSync, now, isUniqueError } from "../../lib/sync.js";

const PAIRING_MINUTES = 10;
const MAX_PENDING = 200;
const MAX_PER_NETWORK = 50;
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L

const display = new Hono();

const randomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => ALPHABET[b % ALPHABET.length]).join("");
const showCode = (code) => `${code.slice(0, 4)}-${code.slice(4)}`;
const randomToken = () =>
    "ds_" + btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

// ---------- public: the screen ----------

display.post("/pair", async (c) => {
    const ip = c.req.header("CF-Connecting-IP") ?? "local";
    if (!(await c.env.LOGIN_IP_LIMITER.limit({ key: `pair|${ip}` })).success) {
        return c.json({ message: "Too many attempts. Please wait a minute and try again." }, 429);
    }

    const stamp = now();
    await c.env.DB.prepare("DELETE FROM display_pairings WHERE expires_at < ?").bind(stamp).run();
    const pending = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM display_pairings").first();
    if (pending.n >= MAX_PENDING) return c.json({ message: "Too many pairings are waiting. Try again later." }, 429);

    const token = randomToken();
    const secretHash = await sha256Hex(token);
    const expiresAt = new Date(Date.now() + PAIRING_MINUTES * 60_000).toISOString();
    for (let attempt = 0; attempt < 3; attempt += 1) {
        const code = randomCode();
        try {
            await c.env.DB.prepare(
                "INSERT INTO display_pairings (code, secret_hash, created_at, expires_at) VALUES (?, ?, ?, ?)",
            )
                .bind(code, secretHash, stamp, expiresAt)
                .run();
            return c.json({ pairingCode: showCode(code), token, expiresAt });
        } catch (error) {
            if (!isUniqueError(error)) throw error; // a code collision: try another one
        }
    }
    return c.json({ message: "Could not create a pairing code. Try again." }, 503);
});

// The screen asks with its own token: pending, approved, revoked or expired.
display.get("/pair/status", async (c) => {
    const header = c.req.header("Authorization") ?? "";
    if (!header.startsWith("Bearer ds_")) return c.json({ message: "Invalid token." }, 401);
    const hash = await sha256Hex(header.slice(7).trim());

    const session = await c.env.DB.prepare("SELECT name, network_id, revoked_at FROM display_sessions WHERE token_hash = ?")
        .bind(hash)
        .first();
    if (session) {
        return c.json(
            session.revoked_at
                ? { status: "revoked" }
                : { status: "approved", name: session.name, networkId: session.network_id },
        );
    }
    const pairing = await c.env.DB.prepare("SELECT code, expires_at FROM display_pairings WHERE secret_hash = ?").bind(hash).first();
    if (pairing && pairing.expires_at > now()) {
        return c.json({ status: "pending", pairingCode: showCode(pairing.code), expiresAt: pairing.expires_at });
    }
    return c.json({ status: "expired" }); // ask for a new code with POST /pair
});

// ---------- Administrator or Moderator, in the active network ----------

display.use("/sessions", authenticate, requireRole("moderator"));
display.use("/sessions/*", authenticate, requireRole("moderator"));
display.use("/pair/approve", authenticate, requireRole("moderator"));

const toClient = (row) => {
    const { layout, ...config } = JSON.parse(row.config);
    return {
        id: row.id,
        name: row.name,
        config,
        hasLayout: Boolean(layout),
        approvedBy: row.approver ?? null,
        createdAt: row.created_at,
        lastSeenAt: row.last_seen_at,
        revokedAt: row.revoked_at,
    };
};

const validName = (name) => typeof name === "string" && name.trim() !== "" && name.trim().length <= 100;

display.post("/pair/approve", async (c) => {
    const user = c.get("user");
    const { networkId } = c.get("access");
    const body = (await c.req.json().catch(() => null)) ?? {};

    const code = String(body.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length !== 8) return c.json({ message: "Enter the 8-character code shown on the screen." }, 400);
    if (!validName(body.name)) return c.json({ message: "Name must be 1 to 100 characters." }, 400);

    const subNetworks = body.subNetworks ?? [];
    if (!Array.isArray(subNetworks) || !subNetworks.every(Number.isInteger)) {
        return c.json({ message: "subNetworks must be a list of network ids." }, 400);
    }
    if (subNetworks.length > 0) {
        const { results } = await c.env.DB.prepare(
            `SELECT id FROM networks WHERE parent_id = ? AND id IN (${subNetworks.map(() => "?").join(",")})`,
        )
            .bind(networkId, ...subNetworks)
            .all();
        if (results.length !== new Set(subNetworks).size) {
            return c.json({ message: "Only sub-networks of this network can be included." }, 400);
        }
    }
    const { layout, error } = await readLayout(c.env.DB, user, networkId, body.layout);
    if (error) return c.json({ message: error }, 400);

    const count = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM display_sessions WHERE network_id = ? AND revoked_at IS NULL")
        .bind(networkId)
        .first();
    if (count.n >= MAX_PER_NETWORK) {
        return c.json({ message: `At most ${MAX_PER_NETWORK} screens per network. Revoke one first.` }, 409);
    }

    const stamp = now();
    const pairing = await c.env.DB.prepare("SELECT secret_hash FROM display_pairings WHERE code = ? AND expires_at > ?")
        .bind(code, stamp)
        .first();
    if (!pairing) return c.json({ message: "That code was not found or has expired. Ask the screen for a new one." }, 404);

    const name = body.name.trim();
    const config = JSON.stringify({ subNetworks: [...new Set(subNetworks)], ...(layout ? { layout } : {}) });
    try {
        await c.env.DB.batch([
            c.env.DB.prepare(
                `INSERT INTO display_sessions (network_id, name, token_hash, config, approved_by, created_at)
                 VALUES (?, ?, ?, ?, ?, ?)`,
            ).bind(networkId, name, pairing.secret_hash, config, user.id, stamp),
            c.env.DB.prepare("DELETE FROM display_pairings WHERE code = ?").bind(code),
            audit(c.env.DB, { networkId, actorId: user.id, action: "display.pair", detail: { name } }),
        ]);
    } catch (e) {
        if (isUniqueError(e)) return c.json({ message: "That screen is already paired." }, 409);
        throw e;
    }
    return c.json({ message: "Screen paired.", name }, 201);
});

display.get("/sessions", async (c) => {
    const { results } = await c.env.DB.prepare(
        `SELECT s.*, u.username AS approver FROM display_sessions s LEFT JOIN users u ON u.id = s.approved_by
         WHERE s.network_id = ? ORDER BY s.id DESC LIMIT 100`,
    )
        .bind(c.get("access").networkId)
        .all();
    return c.json(results.map(toClient));
});

// Rename, and/or change the layout ("mine", a layout object, or null to use the default one).
display.patch("/sessions/:id", async (c) => {
    const user = c.get("user");
    const { networkId } = c.get("access");
    const body = (await c.req.json().catch(() => null)) ?? {};

    const row = await c.env.DB.prepare("SELECT * FROM display_sessions WHERE id = ? AND network_id = ? AND revoked_at IS NULL")
        .bind(Number(c.req.param("id")), networkId)
        .first();
    if (!row) return c.json({ message: "Screen not found." }, 404);

    let name = row.name;
    if (body.name !== undefined) {
        if (!validName(body.name)) return c.json({ message: "Name must be 1 to 100 characters." }, 400);
        name = body.name.trim();
    }
    const config = JSON.parse(row.config);
    if (body.layout !== undefined) {
        const { layout, error } = await readLayout(c.env.DB, user, networkId, body.layout);
        if (error) return c.json({ message: error }, 400);
        if (layout) config.layout = layout;
        else delete config.layout;
    }

    await c.env.DB.batch([
        c.env.DB.prepare("UPDATE display_sessions SET name = ?, config = ? WHERE id = ?").bind(name, JSON.stringify(config), row.id),
        bumpSync(c.env.DB, networkId, "displays"),
        audit(c.env.DB, { networkId, actorId: user.id, action: "display.update", detail: { id: row.id, name } }),
    ]);
    return c.json({ message: "Screen updated." });
});

display.delete("/sessions/:id", async (c) => {
    const { networkId } = c.get("access");
    const id = Number(c.req.param("id"));
    const [revoked] = await c.env.DB.batch([
        c.env.DB.prepare("UPDATE display_sessions SET revoked_at = ? WHERE id = ? AND network_id = ? AND revoked_at IS NULL RETURNING name")
            .bind(now(), id, networkId),
        audit(c.env.DB, { networkId, actorId: c.get("user").id, action: "display.revoke", detail: { id } }),
    ]);
    return revoked.results.length ? c.json({ message: "Screen revoked." }) : c.json({ message: "Screen not found." }, 404);
});

export default display;
