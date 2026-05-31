import { listCities, getCityById } from '../../service/citiesService.js';
import { getForecastForCity } from '../../service/forecastService.js';
import { listObservationsOffset } from '../../service/observationsService.js';
import { citiesCollectionLinks, cityLinks, offsetPaginationLinks } from '../../shared/hateoas.js';
import { asyncRoute } from '../../shared/errorMapper.js';
import { ValidationError } from '../../shared/errors.js';

/** Decorate a domain City with v1 links. */
function representCity(req, city) {
  return { ...city, _links: cityLinks(req, city, 'v1') };
}

export const listCitiesHandler = asyncRoute(async (req, res) => {
  const cities = await listCities();
  res.json({
    count: cities.length,
    items: cities.map((c) => representCity(req, c)),
    _links: citiesCollectionLinks(req, 'v1'),
  });
});

export const getCityHandler = asyncRoute(async (req, res) => {
  const id = parsePositiveInt(req.params.id, 'id');
  const city = await getCityById(id);
  res.json(representCity(req, city));
});

export const getForecastHandler = asyncRoute(async (req, res) => {
  const id = parsePositiveInt(req.params.id, 'id');
  const forecast = await getForecastForCity(id);
  res.json({
    ...forecast,
    _links: {
      self: { href: absolute(req, `/api/v1/cities/${id}/forecast`) },
      city: { href: absolute(req, `/api/v1/cities/${id}`) },
      observations: { href: absolute(req, `/api/v1/cities/${id}/observations`) },
    },
  });
});

export const listObservationsHandler = asyncRoute(async (req, res) => {
  const id = parsePositiveInt(req.params.id, 'id');
  const page = parsePositiveInt(req.query.page ?? '1', 'page');
  const size = parsePositiveInt(req.query.size ?? '25', 'size');

  const result = await listObservationsOffset(id, { page, size });

  res.json({
    cityId: id,
    page: result.page,
    size: result.size,
    total: result.total,
    items: result.items,
    _links: offsetPaginationLinks(req, `/api/v1/cities/${id}/observations`, result),
  });
});

function absolute(req, path) {
  const proto = (req.headers['x-forwarded-proto'] ?? req.protocol) + '';
  const host = (req.headers['x-forwarded-host'] ?? req.get('host')) + '';
  return `${proto}://${host}${path}`;
}

function parsePositiveInt(value, field) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) {
    throw new ValidationError(`${field} must be a positive integer`, { field, value });
  }
  return n;
}
