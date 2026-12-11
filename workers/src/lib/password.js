// PBKDF2-HMAC-SHA256 with a per-user salt and a secret pepper.
// Stored as: pbkdf2$sha256$100000$<salt base64>$<hash base64>
// Web Crypto only, so scripts/seed.js can import this under Node too.
const ITERATIONS = 100_000; // the Workers Web Crypto maximum

const encoder = new TextEncoder();
const toBase64 = (bytes) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function derive(password, salt, pepper, iterations) {
    if (!pepper) throw new Error("PASSWORD_PEPPER is not set.");

    // Pepper first as an HMAC key, then PBKDF2 over the result.
    const hmacKey = await crypto.subtle.importKey(
        "raw",
        encoder.encode(pepper),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
    );
    const peppered = await crypto.subtle.sign("HMAC", hmacKey, encoder.encode(password));

    const baseKey = await crypto.subtle.importKey("raw", peppered, "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
        { name: "PBKDF2", hash: "SHA-256", salt, iterations },
        baseKey,
        256,
    );
    return new Uint8Array(bits);
}

export async function hashPassword(password, pepper) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await derive(password, salt, pepper, ITERATIONS);
    return ["pbkdf2", "sha256", ITERATIONS, toBase64(salt), toBase64(hash)].join("$");
}

export async function verifyPassword(password, stored, pepper) {
    const [scheme, digest, iterations, salt, expected] = String(stored).split("$");
    if (scheme !== "pbkdf2" || digest !== "sha256") return false;

    const actual = await derive(password, fromBase64(salt), pepper, Number(iterations));
    const wanted = fromBase64(expected);

    // Constant-time comparison.
    let diff = actual.length ^ wanted.length;
    for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ wanted[i];
    return diff === 0;
}
