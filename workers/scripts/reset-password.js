// Sets a new password for one user and signs them out everywhere. Recovery tool for the owner.
//   $env:NEW_PASSWORD = "a-new-password"
//   npm run db:reset-password -- <username> --local     (values from .dev.vars unless set in the environment)
//   npm run db:reset-password -- <username> --remote    (PASSWORD_PEPPER must be the same value as the Worker secret)
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { hashPassword } from "../src/lib/password.js";

const remote = process.argv.includes("--remote");
const username = process.argv.slice(2).find((a) => !a.startsWith("--"));
const file = !remote && existsSync(".dev.vars") ? parseEnv(readFileSync(".dev.vars", "utf8")) : {};
const { NEW_PASSWORD: password, PASSWORD_PEPPER: pepper } = { ...file, ...process.env };

if (!username || !/^[A-Za-z0-9._@-]{1,64}$/.test(username)) {
    console.error("Usage: npm run db:reset-password -- <username> [--local|--remote]");
    console.error("(usernames with other characters can be reset from the admin screen)");
    process.exit(1);
}
if (!password || !pepper) {
    console.error("NEW_PASSWORD and PASSWORD_PEPPER are required.");
    process.exit(1);
}
if (password.length < 8 || password.length > 200 || (remote && password.length < 12)) {
    console.error(remote ? "Use 12 to 200 characters for the deployed database." : "Use 8 to 200 characters.");
    process.exit(1);
}

const hash = await hashPassword(password, pepper); // base64 and "$" only: safe inside quotes
const sqlFile = ".reset.tmp.sql";
writeFileSync(
    sqlFile,
    `UPDATE users SET password_hash = '${hash}', token_version = token_version + 1 WHERE username = '${username}';\n`,
);

const result = spawnSync(
    `npx wrangler d1 execute coefficient ${remote ? "--remote" : "--local"} --file ${sqlFile}`,
    { stdio: "inherit", shell: true },
);
rmSync(sqlFile);
console.log("If the output shows 0 rows written, no user has that username.");
process.exit(result.status ?? 1);
