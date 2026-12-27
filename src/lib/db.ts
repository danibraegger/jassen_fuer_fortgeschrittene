import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __jassPgPool: Pool | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getPool(): Pool {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL ist nicht konfiguriert.");
  }

  if (!globalThis.__jassPgPool) {
    globalThis.__jassPgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: 10,
      idleTimeoutMillis: 30_000,
    });
  }

  return globalThis.__jassPgPool;
}
