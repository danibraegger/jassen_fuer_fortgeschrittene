import { neon } from "@neondatabase/serverless";
import { getEnv } from "@/lib/env";

export function isDatabaseConfigured(): boolean {
  return Boolean(getEnv("DATABASE_URL"));
}

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<{ rows: T[]; rowCount: number }> {
  const url = getEnv("DATABASE_URL");
  if (!url) {
    throw new Error("DATABASE_URL ist nicht konfiguriert.");
  }

  const sql = neon(url);
  const rows = (await sql.query(text, params)) as T[];
  return { rows, rowCount: rows.length };
}
