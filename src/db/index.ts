import "server-only";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";
import { logger } from "@/lib/logger";

export type DB = PgDatabase<PgQueryResultHKT, typeof schema>;

type Holder = { promise?: Promise<DB> };
const g = globalThis as unknown as { __parlaDb?: Holder };
const holder: Holder = (g.__parlaDb ??= {});

const migrationsFolder = path.join(process.cwd(), "drizzle");

async function init(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const pool = new Pool({ connectionString: url, max: Number(process.env.DB_POOL_MAX ?? 10) });
    const db = drizzle(pool, { schema }) as unknown as DB;
    if (process.env.AUTO_MIGRATE === "true") {
      const { migrate } = await import("drizzle-orm/node-postgres/migrator");
      await migrate(db as never, { migrationsFolder });
    }
    logger.info("db.ready", { driver: "postgres" });
    return db;
  }

  // Serverless hosts have no writable, persistent disk for the embedded database.
  if (process.env.VERCEL) throw new Error("DATABASE_URL is not set: connect a PostgreSQL database (e.g. Neon) to this Vercel project.");

  // Embedded PostgreSQL (WASM) for zero-config local development and tests.
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dir = process.env.PGLITE_DIR ?? "./.data/pglite";
  const client = dir === "memory://" ? new PGlite() : new PGlite(path.resolve(/*turbopackIgnore: true*/ dir));
  const db = drizzle(client, { schema }) as unknown as DB;
  await migrate(db as never, { migrationsFolder });
  logger.info("db.ready", { driver: "pglite", dir });
  return db;
}

export function getDb(): Promise<DB> {
  holder.promise ??= init().catch((err) => {
    holder.promise = undefined;
    throw err;
  });
  return holder.promise;
}

export { schema };
