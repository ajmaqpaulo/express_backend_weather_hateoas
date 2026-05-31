import { query, queryOne } from '../data/pool.js';
import { NotFoundError } from '../shared/errors.js';

/** @typedef {{
 *  id: number,
 *  observedAt: string,
 *  temperatureC: number,
 *  humidityPct: number,
 *  windKph: number,
 *  condition: string
 * }} Observation
 */

function rowToObservation(row) {
  return {
    id: Number(row.id),
    observedAt: new Date(row.observed_at).toISOString(),
    temperatureC: Number(row.temperature_c),
    humidityPct: Number(row.humidity_pct),
    windKph: Number(row.wind_kph),
    condition: String(row.condition),
  };
}

async function assertCityExists(cityId) {
  const row = await queryOne(
    'SELECT 1 AS x FROM cities WHERE id = $1',
    [cityId], 'cities.exists',
  );
  if (!row) throw new NotFoundError('City', cityId);
}

/**
 * Offset-based pagination used by v1.
 *
 * @param {number} cityId
 * @param {{ page: number, size: number }} pageOpts
 * @returns {Promise<{ items: Observation[], total: number, page: number, size: number }>}
 */
export async function listObservationsOffset(cityId, pageOpts) {
  await assertCityExists(cityId);

  const page = Math.max(1, pageOpts.page);
  const size = Math.min(100, Math.max(1, pageOpts.size));
  const offset = (page - 1) * size;

  const totalRow = await queryOne(
    'SELECT COUNT(*)::INT AS c FROM observations WHERE city_id = $1',
    [cityId], 'obs.count',
  );
  const total = Number(totalRow?.c ?? 0);

  const rows = await query(
    `SELECT id, observed_at, temperature_c, humidity_pct, wind_kph, condition
       FROM observations
      WHERE city_id = $1
      ORDER BY observed_at DESC, id DESC
      LIMIT $2 OFFSET $3`,
    [cityId, size, offset], 'obs.page.offset',
  );

  return { items: rows.map(rowToObservation), total, page, size };
}

/**
 * Cursor-based pagination used by v2. The cursor is a base64-encoded
 * `<observedAtISO>|<id>` pair — opaque to the client, easy to debug.
 *
 * The WHERE clause uses the canonical "tuple comparison" trick to keep
 * the cursor stable when multiple rows share the same observed_at:
 *
 *     observed_at < $cursorAt
 *       OR (observed_at = $cursorAt AND id < $cursorId)
 *
 * That guarantees a strict total order over the result set; without the
 * second branch, ties would cause skipped or duplicated rows.
 *
 * @param {number} cityId
 * @param {{ limit: number, cursor?: string }} opts
 */
export async function listObservationsCursor(cityId, opts) {
  await assertCityExists(cityId);
  const limit = Math.min(100, Math.max(1, opts.limit));

  let observedBefore = null;
  let idBefore = null;
  if (opts.cursor) {
    const decoded = decodeCursor(opts.cursor);
    if (decoded) {
      observedBefore = decoded.observedAt;
      idBefore = decoded.id;
    }
  }

  // Peek one ahead so we know whether to emit a nextCursor.
  const rows = await query(
    `SELECT id, observed_at, temperature_c, humidity_pct, wind_kph, condition
       FROM observations
      WHERE city_id = $1
        AND ($2::TIMESTAMPTZ IS NULL
             OR observed_at < $2::TIMESTAMPTZ
             OR (observed_at = $2::TIMESTAMPTZ AND id < $3))
      ORDER BY observed_at DESC, id DESC
      LIMIT $4`,
    [cityId, observedBefore, idBefore, limit + 1],
    'obs.page.cursor',
  );

  const items = rows.slice(0, limit).map(rowToObservation);
  const hasMore = rows.length > limit;
  const nextCursor = hasMore && items.length > 0
    ? encodeCursor(items[items.length - 1].observedAt, items[items.length - 1].id)
    : undefined;

  return { items, limit, nextCursor };
}

function encodeCursor(observedAt, id) {
  return Buffer.from(`${observedAt}|${id}`).toString('base64url');
}

function decodeCursor(cursor) {
  try {
    const text = Buffer.from(cursor, 'base64url').toString('utf8');
    const [observedAt, idRaw] = text.split('|');
    const id = Number(idRaw);
    if (!observedAt || !Number.isFinite(id)) return null;
    return { observedAt, id };
  } catch {
    return null;
  }
}
