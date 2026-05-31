import { Router } from 'express';
import {
  listCitiesHandler,
  getCityHandler,
  getForecastHandler,
  listObservationsHandler,
} from './cities.handler.js';
import { metricsMiddleware } from '../../shared/metrics.js';

/**
 * v1 API. Read-only and offset-paginated. Once shipped, this shape never
 * changes — that is the entire reason v2 exists as a sibling route, instead
 * of mutating these handlers.
 */
export function v1Router() {
  const r = Router();
  r.use(metricsMiddleware('v1'));

  r.get('/cities', listCitiesHandler);
  r.get('/cities/:id', getCityHandler);
  r.get('/cities/:id/forecast', getForecastHandler);
  r.get('/cities/:id/observations', listObservationsHandler);

  return r;
}
