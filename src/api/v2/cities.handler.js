import { createCity, getCityById, listCities } from '../../service/citiesService.js';
import { getForecastForCity } from '../../service/forecastService.js';
import { listObservationsCursor } from '../../service/observationsService.js';
import {
  citiesCollectionLinks,
  cityLinks,
  cursorPaginationLinks,
  link,
} from '../../shared/hateoas.js';
import { asyncRoute } from '../../shared/errorMapper.js';
import { ValidationError } from '../../shared/errors.js';

/**
 * v2 differs from v1 in three ways:
 *   1. _embedded — list responses include the latest observation per city
 *      so clients with one screen of cities save N round-trips.
 *   2. Single-city responses embed the 3-day forecast.
 *   3. Observations use cursor pagination instead of offset.
 *
 * The wire format change is breaking (different keys + pagination strategy),
 * which is exactly why this is a new major version and not a v1 patch.
 */

function representCityV2(req, city, embedded) {
  const out = {
    ...city,
    _links: cityLinks(req, city, 'v2'),
  };
  if (embedded) out._embedded = embedded;
  return out;
}

export const listCitiesHandler = asyncRoute(async (req, res) => {
  const cities = await listCities();
  res.json({
    count: cities.length,
    items: cities.map((c) => representCityV2(req, c)),
    _links: citiesCollectionLinks(req, 'v2'),
  });
});

export const getCityHandler = asyncRoute(async (req, res) => {
  const id = parsePositiveInt(req.params.id, 'id');
  const [city, forecast] = await Promise.all([
    getCityById(id),
    getForecastForCity(id),
  ]);
  res.json(representCityV2(req, city, { forecast }));
});

export const createCityHandler = asyncRoute(async (req, res) => {
  const created = await createCity(req.body);
  res.status(201)
    .set('Location', `${req.protocol}://${req.get('host')}/api/v2/cities/${created.id}`)
    .json(representCityV2(req, created));
});

export const getForecastHandler = asyncRoute(async (req, res) => {
  const id = parsePositiveInt(req.params.id, 'id');
  const forecast = await getForecastForCity(id);
  res.json({
    ...forecast,
    _links: {
      self: link(req, `/api/v2/cities/${id}/forecast`),
      city: link(req, `/api/v2/cities/${id}`),
      observations: link(req, `/api/v2/cities/${id}/observations`),
    },
  });
});

export const listObservationsHandler = asyncRoute(async (req, res) => {
  const id = parsePositiveInt(req.params.id, 'id');
  const limit = parsePositiveInt(req.query.limit ?? '25', 'limit');
  const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;

  const result = await listObservationsCursor(id, { limit, cursor });

  res.json({
    cityId: id,
    limit: result.limit,
    nextCursor: result.nextCursor,
    items: result.items,
    _links: cursorPaginationLinks(req, `/api/v2/cities/${id}/observations`, result),
  });
});

function parsePositiveInt(value, field) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) {
    throw new ValidationError(`${field} must be a positive integer`, { field, value });
  }
  return n;
}
