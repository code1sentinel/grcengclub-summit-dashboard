// Reads and validates the Neon env vars with @neon/env, typed from neon.ts.
// Values come from .env.local (loaded by `node --env-file-if-exists`) and are never logged.
import { parseEnv } from "@neon/env";
import config from "../neon.ts";

export function loadEnv() {
  const env = parseEnv(config, [
    "DATABASE_URL",
    "DATABASE_URL_UNPOOLED",
    "NEON_REALTIME_URL",
    "NEON_REALTIME_SECRET",
  ]);
  const dbName = new URL(env.postgres.databaseUrl).pathname.replace(/^\//, "") || "neondb";
  return {
    databaseUrl: env.postgres.databaseUrl, // pooled: app queries
    databaseUrlUnpooled: env.postgres.databaseUrlUnpooled, // direct: migrations and seed
    realtimeUrl: env.realtime.url,
    realtimeSecret: env.realtime.secret,
    dbName,
    port: Number(process.env.PORT || 3000),
  };
}
