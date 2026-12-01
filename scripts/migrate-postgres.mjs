import { readFile, writeFile } from "node:fs/promises";
import { getMigrations } from "better-auth/db/migration";
import { getPool } from "../lib/postgres.mjs";
import { makeAuth } from "../lib/auth-config.mjs";
const pool = getPool();
try {
  await pool.query(await readFile(new URL("../migrations/001-postgres.sql", import.meta.url), "utf8"));
  await pool.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(30112026)");
    for (const name of ["002-content-and-phone.sql", "003-video-and-portrait.sql", "004-fixed-slots.sql", "005-marie-geuns.sql"]) {
    if (!(await client.query("SELECT 1 FROM schema_migrations WHERE name=$1", [name])).rowCount) {
      await client.query(await readFile(new URL(`../migrations/${name}`, import.meta.url), "utf8"));
      await client.query("INSERT INTO schema_migrations(name) VALUES($1)", [name]);
    }
    }
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  const plan = await getMigrations(makeAuth(pool).options);
  const authSql = await plan.compileMigrations();
  if (authSql.trim()) await writeFile(new URL("../migrations/auth-schema.sql", import.meta.url), authSql);
  await plan.runMigrations();
  console.log("Application and authentication schema ready.");
} finally { await pool.end(); }
