import pg from 'pg';
import { config } from '../shared/config.js';
import { logger } from '../shared/logger.js';
import { dbDuration } from '../shared/metrics.js';

const { Pool } = pg;

/**
 * node-postgres pool against CockroachDB. CockroachDB speaks the Postgres
 * wire protocol so we use the standard `pg` driver — no Cockroach-specific
 * client needed. Behavioral differences matter at the SQL level (serializable
 * by default, no SELECT FOR UPDATE NOWAIT), which is exactly what makes the
 * choice interesting versus a "real" Postgres.
 *
 * Connection: either DATABASE_URL or PG-style host/port/user/password.
 */

/** @type {pg.Pool | null} */
let pool = null;

/** Initialize the connection pool. Idempotent — safe to call twice. */
export async function initPool() {
  if (pool) return pool;

  const poolConfig = config.db.connectionString
    ? { connectionString: config.db.connectionString }
    : {
        host: config.db.host,
        port: config.db.port,
        user: config.db.user,
        password: config.db.password,
        database: config.db.database,
      };

  pool = new Pool({
    ...poolConfig,
    min: config.db.poolMin,
    max: config.db.poolMax,
    ssl: config.db.ssl ? { rejectUnauthorized: false } : false,
    application_name: 'weather-hateoas',
    statement_timeout: 10_000,
  });

  pool.on('error', (err) => {
    logger.error({ err: { message: err.message } }, 'pg pool error');
  });

  // Probe the connection so a misconfigured pool fails the boot, not the
  // first request.
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
  } finally {
    client.release();
  }

  logger.info({
    poolMin: config.db.poolMin,
    poolMax: config.db.poolMax,
    host: config.db.host,
    port: config.db.port,
    database: config.db.database,
  }, 'cockroachdb pool ready');

  return pool;
}

export async function closePool() {
  if (!pool) return;
  await pool.end();
  pool = null;
}

/**
 * Executes a parameterized query and returns the rows. pg uses positional
 * `$1, $2, ...` placeholders (Postgres-style), not the `:name` binds Oracle
 * used — the service layer was rewritten to match.
 *
 * @template T
 * @param {string} sql
 * @param {unknown[]} [params]
 * @param {string} [opName]
 * @returns {Promise<T[]>}
 */
export async function query(sql, params = [], opName = 'unknown') {
  if (!pool) throw new Error('pg pool not initialized');
  const start = process.hrtime.bigint();
  try {
    const res = await pool.query(sql, params);
    return /** @type {T[]} */ (res.rows);
  } finally {
    const elapsedNs = Number(process.hrtime.bigint() - start);
    dbDuration.observe({ op: opName }, elapsedNs / 1e9);
  }
}

/**
 * Single-row variant that returns null when nothing matched.
 *
 * @template T
 * @param {string} sql
 * @param {unknown[]} [params]
 * @param {string} [opName]
 * @returns {Promise<T | null>}
 */
export async function queryOne(sql, params = [], opName = 'unknown') {
  const rows = await query(sql, params, opName);
  return /** @type {T | null} */ (rows[0] ?? null);
}

/**
 * Executes a DML and returns the number of rows affected.
 *
 * @param {string} sql
 * @param {unknown[]} [params]
 * @param {string} [opName]
 */
export async function execute(sql, params = [], opName = 'unknown') {
  if (!pool) throw new Error('pg pool not initialized');
  const start = process.hrtime.bigint();
  try {
    const res = await pool.query(sql, params);
    return res.rowCount ?? 0;
  } finally {
    const elapsedNs = Number(process.hrtime.bigint() - start);
    dbDuration.observe({ op: opName }, elapsedNs / 1e9);
  }
}
