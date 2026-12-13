import { sign, verify } from "hono/jwt";

const LIFETIME_SECONDS = 24 * 60 * 60;

function secret(env) {
    if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
        throw new Error("JWT_SECRET must be set (32+ characters).");
    }
    return env.JWT_SECRET;
}

export function issueToken(env, user) {
    const now = Math.floor(Date.now() / 1000);
    return sign(
        { sub: String(user.id), ver: user.token_version, iat: now, exp: now + LIFETIME_SECONDS },
        secret(env),
        "HS256",
    );
}

export async function readToken(env, token) {
    const key = secret(env); // a missing secret is a server error, not a bad token
    try {
        return await verify(token, key, "HS256");
    } catch {
        return null;
    }
}

/** A guest session token (no user row). Valid for a day, or until the session ends if that is sooner. */
export function issueGuestToken(env, session) {
    const now = Math.floor(Date.now() / 1000);
    const ends = session.expires_at ? Math.floor(Date.parse(session.expires_at) / 1000) : Infinity;
    return sign(
        { sub: "guest", gs: session.id, iat: now, exp: Math.min(now + LIFETIME_SECONDS, ends) },
        secret(env),
        "HS256",
    );
}
