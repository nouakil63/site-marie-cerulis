import { getPool } from "./postgres.mjs";
import type { QueryResult } from "pg";

const result = (value: QueryResult) => ({ results: value.rows as Record<string, unknown>[], meta: { changes: value.rowCount ?? 0 } });
class Statement {
  readonly sql: string;
  constructor(readonly source: string, readonly values: unknown[] = []) {
    let index = 0;
    // Only application-owned SQL reaches this adapter; values remain parameters.
    this.sql = source.replace(/\?/g, () => `$${++index}`).replace(/\bend\b/g, '"end"');
  }
  bind(...values: unknown[]) { return new Statement(this.source, values); }
  async first<T = Record<string, unknown>>(): Promise<T | null> {
    return (await getPool().query(this.sql, this.values)).rows[0] ?? null;
  }
  async all<T = Record<string, unknown>>() {
    return { results: (await getPool().query(this.sql, this.values)).rows as T[] };
  }
  async run() { return result(await getPool().query(this.sql, this.values)); }
}

export function database() {
  return {
    prepare: (sql: string) => new Statement(sql),
    async batch(statements: Statement[]) {
      // Serializable transactions preserve atomic slot ownership during concurrent moves.
      for (let attempt = 0; ; attempt++) {
        const client = await getPool().connect();
        try {
          await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
          const results = [];
          for (const statement of statements) results.push(result(await client.query(statement.sql, statement.values)));
          await client.query("COMMIT");
          return results;
        } catch (error) {
          await client.query("ROLLBACK");
          if (attempt < 2 && ["40001", "40P01"].includes((error as { code?: string }).code ?? "")) continue;
          throw error;
        } finally { client.release(); }
      }
    },
  };
}
