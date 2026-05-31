/**
 * Process configuration. Resolved once on boot from env vars so the rest
 * of the code does not call process.env directly — easier to test and
 * inventory.
 */
export const config = Object.freeze({
  port: parseInt(process.env.PORT ?? '3050', 10),
  shutdownTimeoutMs: parseInt(process.env.SHUTDOWN_TIMEOUT_MS ?? '20000', 10),
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS ?? '60000', 10),
    max: parseInt(process.env.RATE_LIMIT_MAX ?? '60', 10),
  },
  /**
   * CockroachDB connection. Accepts either a full DATABASE_URL or the
   * individual PG-style env vars (PGHOST/PGPORT/...) — same shape libpq,
   * psql and pgAdmin already use.
   */
  db: {
    connectionString: process.env.DATABASE_URL ?? null,
    host: process.env.PGHOST ?? 'localhost',
    port: parseInt(process.env.PGPORT ?? '26257', 10),
    user: process.env.PGUSER ?? 'root',
    password: process.env.PGPASSWORD ?? '',
    database: process.env.PGDATABASE ?? 'weather',
    poolMin: parseInt(process.env.PG_POOL_MIN ?? '2', 10),
    poolMax: parseInt(process.env.PG_POOL_MAX ?? '10', 10),
    ssl: process.env.PGSSL === 'true',
  },
  publicBaseUrl: process.env.PUBLIC_BASE_URL ?? null, // null => derived from request
  env: process.env.NODE_ENV ?? 'development',
});
