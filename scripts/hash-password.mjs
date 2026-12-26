// Zero-dependency helper to generate ADMIN_PASSWORD_HASH and SESSION_SECRET
// for Cloudflare Workers Secrets (never store plaintext passwords in Git).
//
// Usage:
//   node scripts/hash-password.mjs "YourStrongPassword"
// Or pass no argument to be prompted interactively (hidden input not needed if run locally).

import crypto from "node:crypto";
import readline from "node:readline/promises";

const ITERATIONS = 100000;

let password = process.argv[2];
if (!password) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  password = await rl.question("Enter admin password to hash: ");
  rl.close();
}

if (!password || password.length < 6) {
  console.error("Password must be at least 6 characters.");
  process.exit(1);
}

const salt = crypto.randomBytes(16);
const derived = crypto.pbkdf2Sync(password, salt, ITERATIONS, 32, "sha256");
const hashString = `pbkdf2$${ITERATIONS}$${salt.toString("hex")}$${derived.toString("hex")}`;
const sessionSecret = crypto.randomBytes(32).toString("hex");

console.log("\nCopy these values into `npx wrangler secret put` or your local `.dev.vars`:\n");
console.log(`ADMIN_PASSWORD_HASH=${hashString}`);
console.log(`SESSION_SECRET=${sessionSecret}`);
console.log("");
