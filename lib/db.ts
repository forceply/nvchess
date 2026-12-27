import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __nvchess_pool__: Pool | undefined;
}

const databaseUrl =
  process.env.DATABASE_URL || process.env.NEON_DATABASE_URL || "";

if (!databaseUrl) {
  // Avoid throwing during build; runtime will log clearer error when used.
  // eslint-disable-next-line no-console
  console.warn(
    "DATABASE_URL is not set. Set DATABASE_URL or NEON_DATABASE_URL in your environment."
  );
}

export const pool: Pool =
  global.__nvchess_pool__ ||
  new Pool({
    connectionString: databaseUrl,
    connectionTimeoutMillis: 5_000,
    ssl: {
      rejectUnauthorized: false,
    },
  });

if (process.env.NODE_ENV !== "production") global.__nvchess_pool__ = pool;
