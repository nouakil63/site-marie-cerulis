import pg from "pg";

// Millisecond timestamps stay within JavaScript's exact integer range.
pg.types.setTypeParser(20, (value) => {
  const number = Number(value);
  if (!Number.isSafeInteger(number)) throw new Error("Integer outside safe range");
  return number;
});

let pool;
export function getPool() {
  if (!process.env.DATABASE_URL) throw new Error("Base de données indisponible.");
  const url = new URL(process.env.DATABASE_URL);
  url.searchParams.set("sslmode", "verify-full");
  return pool ??= new pg.Pool({
    connectionString: url.toString(),
    max: 5,
    idleTimeoutMillis: 20000,
    connectionTimeoutMillis: 15000,
    allowExitOnIdle: true,
  });
}
