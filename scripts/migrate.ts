/**
 * Applies the SQL migrations in ./drizzle.
 *   DATABASE_URL set   → migrates that PostgreSQL database (use in CI/CD before `next start`;
 *                        DATABASE_URL_UNPOOLED wins when set, as Neon's Vercel integration provides).
 *   DATABASE_URL unset → migrates the embedded PGlite database at PGLITE_DIR (default ./.data/pglite).
 * Safe to run repeatedly: already-applied migrations are skipped.
 */
import path from "node:path";

const migrationsFolder = path.join(process.cwd(), "drizzle");

async function main() {
  // Neon's Vercel integration also provides a direct (unpooled) URL; DDL is safest there.
  const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url && process.env.VERCEL) {
    console.error("DATABASE_URL is not set. Connect a PostgreSQL database to this Vercel project (Storage → Neon), then redeploy.");
    process.exit(1);
  }
  if (url) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const pool = new Pool({ connectionString: url, max: 1 });
    try {
      await migrate(drizzle(pool), { migrationsFolder });
    } finally {
      await pool.end();
    }
    console.log("Migrations applied to PostgreSQL.");
    return;
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dir = process.env.PGLITE_DIR ?? "./.data/pglite";
  const client = dir === "memory://" ? new PGlite() : new PGlite(path.resolve(dir));
  try {
    await migrate(drizzle(client), { migrationsFolder });
  } finally {
    await client.close();
  }
  console.log(`Migrations applied to embedded PGlite (${dir}).`);
}

main().catch((err) => {
  console.error("Migration failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
