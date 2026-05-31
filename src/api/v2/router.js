import { Router } from 'express';
import express from 'express';
import {
  listCitiesHandler,
  getCityHandler,
  createCityHandler,
  getForecastHandler,
  listObservationsHandler,
} from './cities.handler.js';
import { metricsMiddleware } from '../../shared/metrics.js';

/**
 * v2 API. Adds POST /cities, _embedded on GET, cursor pagination on
 * observations. Lives in a sibling route so v1 clients are not affected.
 */
export function v2Router() {
  const r = Router();
  r.use(metricsMiddleware('v2'));
  r.use(express.json({ limit: '64kb' }));

  r.get('/cities', listCitiesHandler);
  r.post('/cities', createCityHandler);
  r.get('/cities/:id', getCityHandler);
  r.get('/cities/:id/forecast', getForecastHandler);
  r.get('/cities/:id/observations', listObservationsHandler);

  return r;
}
