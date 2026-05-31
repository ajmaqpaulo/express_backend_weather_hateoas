import { query, queryOne, execute } from '../data/pool.js';
import { ConflictError, NotFoundError, ValidationError } from '../shared/errors.js';

/** @typedef {{ id: number, name: string, country: string, latitude: number, longitude: number }} City */

/**
 * Maps a pg row (lowercase keys) into a domain City object.
 * `latitude` and `longitude` come back as strings from DECIMAL columns —
 * Number() casts them safely.
 */
function rowToCity(row) {
  return {
    id: Number(row.id),
    name: String(row.name),
    country: String(row.country),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
  };
}

/** @returns {Promise<City[]>} */
export async function listCities() {
  const rows = await query(
    'SELECT id, name, country, latitude, longitude FROM cities ORDER BY name',
    [], 'cities.list',
  );
  return rows.map(rowToCity);
}

/** @returns {Promise<City>} */
export async function getCityById(id) {
  const row = await queryOne(
    `SELECT id, name, country, latitude, longitude
       FROM cities
      WHERE id = $1`,
    [id], 'cities.byId',
  );
  if (!row) throw new NotFoundError('City', id);
  return rowToCity(row);
}

/**
 * Creates a city (v2 only). Validates input, returns the inserted row via
 * RETURNING (a Postgres / CockroachDB convenience), surfaces uniqueness
 * violations as ConflictError.
 *
 * @param {{ name: string, country: string, latitude: number, longitude: number }} input
 * @returns {Promise<City>}
 */
export async function createCity(input) {
  validateCityInput(input);

  let row;
  try {
    const rows = await query(
      `INSERT INTO cities (name, country, latitude, longitude)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, country, latitude, longitude`,
      [input.name, input.country, input.latitude, input.longitude],
      'cities.insert',
    );
    row = rows[0];
  } catch (err) {
    // CockroachDB / Postgres: 23505 = unique_violation.
    if (err?.code === '23505') {
      throw new ConflictError(`City with name '${input.name}' already exists.`);
    }
    throw err;
  }

  if (!row) throw new Error('insert succeeded but RETURNING produced no row');
  return rowToCity(row);
}

function validateCityInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') errors.push('body must be an object');
  if (typeof input?.name !== 'string' || input.name.trim().length < 2 || input.name.length > 80) {
    errors.push('name must be a string of 2..80 characters');
  }
  if (typeof input?.country !== 'string' || input.country.length !== 2) {
    errors.push('country must be a 2-letter ISO code');
  }
  if (typeof input?.latitude !== 'number' || input.latitude < -90 || input.latitude > 90) {
    errors.push('latitude must be a number between -90 and 90');
  }
  if (typeof input?.longitude !== 'number' || input.longitude < -180 || input.longitude > 180) {
    errors.push('longitude must be a number between -180 and 180');
  }
  if (errors.length) {
    throw new ValidationError('Invalid city payload', { errors });
  }
}

export { execute };  // re-exported for tests that need direct DB access
