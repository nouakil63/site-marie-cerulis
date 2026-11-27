import { readFile, writeFile } from "node:fs/promises";
import { getMigrations } from "better-auth/db/migration";
import { getPool } from "../lib/postgres.mjs";
import { makeAuth } from "../lib/auth-config.mjs";
const pool = getPool();
try {
  await pool.query(await readFile(new URL("../migrations/001-postgres.sql", import.meta.url), "utf8"));
  const plan = await getMigrations(makeAuth(pool).options);
  await writeFile(new URL("../migrations/auth-schema.sql", import.meta.url), await plan.compileMigrations());
  await plan.runMigrations();
  console.log("Application and authentication schema ready.");
} finally { await pool.end(); }
