import { getCloudflareContext } from "@opennextjs/cloudflare";

export function getEnv(name: string): string | undefined {
  if (process.env[name]) {
    return process.env[name];
  }

  try {
    const { env } = getCloudflareContext();
    const record = env as unknown as Record<string, unknown>;
    const val = record?.[name];
    if (typeof val === "string" && val.length > 0) {
      return val;
    }
  } catch {
    // Lokal (next dev) ausserhalb von Cloudflare Workers
  }

  return undefined;
}
