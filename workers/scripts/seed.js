// Creates the first Administrator. An existing user is never overwritten.
//   npm run db:seed          local database, values from .dev.vars
//   npm run db:seed:remote   deployed database, values from environment variables:
//                            SEED_ADMIN_PASSWORD and PASSWORD_PEPPER (same value as the Worker secret)
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { hashPassword } from "../src/lib/password.js";

const remote = process.argv.includes("--remote");
const file = !remote && existsSync(".dev.vars") ? parseEnv(readFileSync(".dev.vars", "utf8")) : {};
const { SEED_ADMIN_PASSWORD: password, PASSWORD_PEPPER: pepper } = { ...file, ...process.env };

if (!password || !pepper) {
    console.error("SEED_ADMIN_PASSWORD and PASSWORD_PEPPER are required.");
    process.exit(1);
}
// The deployed app is reachable by anyone, so the test password is refused there.
if (remote && (password === "administratorpassword" || password.length < 12)) {
    console.error("Use a real password of 12+ characters for the deployed database.");
    process.exit(1);
}

const hash = await hashPassword(password, pepper); // base64 and "$" only: safe inside quotes
const sqlFile = ".seed.tmp.sql";
writeFileSync(
    sqlFile,
    `INSERT OR IGNORE INTO users (username, password_hash, is_admin) VALUES ('admin', '${hash}', 1);\n`,
);

const result = spawnSync(
    `npx wrangler d1 execute coefficient ${remote ? "--remote" : "--local"} --file ${sqlFile}`,
    { stdio: "inherit", shell: true },
);
rmSync(sqlFile);
process.exit(result.status ?? 1);
