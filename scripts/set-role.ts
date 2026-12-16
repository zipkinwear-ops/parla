/**
 * Grants or removes the moderator role (operators only; there is deliberately
 * no in-app way to promote yourself).
 *   npm run user:role -- someone@example.com moderator
 *   npm run user:role -- someone@example.com learner
 * Uses DATABASE_URL when set, otherwise the embedded PGlite at PGLITE_DIR.
 */
import path from "node:path";

const ROLES = new Set(["learner", "moderator", "admin"]);

async function main() {
  const [email, role] = process.argv.slice(2);
  if (!email || !role || !ROLES.has(role)) {
    console.error("Usage: npm run user:role -- <email> <learner|moderator|admin>");
    process.exit(2);
  }
  const sql = "update users set role = $1 where email = $2 returning id";
  const params = [role, email.trim().toLowerCase()];
  let updated = 0;
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: url, max: 1 });
    try {
      updated = (await pool.query(sql, params)).rowCount ?? 0;
    } finally {
      await pool.end();
    }
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const dir = process.env.PGLITE_DIR ?? "./.data/pglite";
    const client = new PGlite(path.resolve(dir));
    try {
      updated = (await client.query(sql, params)).rows.length;
    } finally {
      await client.close();
    }
  }
  if (!updated) {
    console.error("No account with that email.");
    process.exit(1);
  }
  console.log(`Role set to ${role}.`);
}

main().catch((err) => {
  console.error("Failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
