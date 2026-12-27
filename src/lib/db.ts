import { Pool } from "@neondatabase/serverless";

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getPool(): Pool {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL ist nicht konfiguriert.");
  }

  return new Pool({
    connectionString: process.env.DATABASE_URL,
  });
}
