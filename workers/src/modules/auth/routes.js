import { Hono } from "hono";
import { hashPassword, verifyPassword } from "../../lib/password.js";
import { issueToken } from "../../lib/token.js";
import { legacyRole, resolveNetwork } from "../../lib/access.js";
import { authenticate } from "../../middleware/authenticate.js";

const auth = new Hono();

import { iconVersion } from "../../lib/icon.js";

const toClient = (user, access) => ({
    id: user.id,
    username: user.username,
    displayName: user.display_name ?? user.username,
    // Version of the icon (use it in ?v= of GET /api/users/:id/icon), or null when there is none.
    icon: user.icon_key ? iconVersion(user.icon_key) : null,
    role: legacyRole(access.role),
    networkId: access.networkId,
    // "user", or "guest" / "display" for a session without an account.
    kind: access.display ? "display" : access.session ? "guest" : "user",
});

// Verified against when the username is unknown, so both failures take the same time.
let dummyHash;

auth.post("/login", async (c) => {
    const ip = c.req.header("CF-Connecting-IP") ?? "local";
    const tooMany = () =>
        c.json({ message: "Too many login attempts. Please wait a minute and try again." }, 429);
    // A loose limit per address, because a whole school can share one.
    if (!(await c.env.LOGIN_IP_LIMITER.limit({ key: ip })).success) return tooMany();

    const body = await c.req.json().catch(() => null);
    const { username, password } = body ?? {};
    if (
        typeof username !== "string" ||
        typeof password !== "string" ||
        !username ||
        !password ||
        username.length > 64 ||
        password.length > 200
    ) {
        return c.json({ message: "Username and password are required." }, 400);
    }

    // The strict limit is per address and username.
    if (!(await c.env.LOGIN_LIMITER.limit({ key: `${ip}|${username.toLowerCase()}` })).success) return tooMany();

    const user = await c.env.DB.prepare("SELECT * FROM users WHERE username = ?")
        .bind(username)
        .first();
    const pepper = c.env.PASSWORD_PEPPER;
    dummyHash ??= await hashPassword("not-a-real-password", pepper);
    const valid = await verifyPassword(password, user?.password_hash ?? dummyHash, pepper);

    if (!user || !valid) return c.json({ message: "Invalid username or password." }, 401);

    const access = await resolveNetwork(c.env.DB, user);
    if (!access) return c.json({ message: "This account is not in any network." }, 403);

    return c.json({ token: await issueToken(c.env, user), user: toClient(user, access) });
});

auth.get("/me", authenticate, (c) => c.json(toClient(c.get("user"), c.get("access"))));

export default auth;
