import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import pinoHttp from 'pino-http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

import { correlationMiddleware } from './shared/correlation.js';
import { rateLimitMiddleware } from './shared/rateLimit.js';
import { errorMapper } from './shared/errorMapper.js';
import { prometheusClient } from './shared/metrics.js';
import { logger } from './shared/logger.js';
import { link } from './shared/hateoas.js';

import { v1Router } from './api/v1/router.js';
import { v2Router } from './api/v2/router.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Builds the fully-wired Express app. Kept separate from server.js so
 * integration tests can boot the app without binding a port.
 */
export function buildApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({ exposedHeaders: ['X-Request-Id', 'RateLimit-Limit', 'RateLimit-Remaining', 'RateLimit-Reset', 'Retry-After'] }));
  app.use(compression());
  app.use(correlationMiddleware());
  app.use(pinoHttp({ logger, customProps: (req) => ({ requestId: req.requestId }) }));

  // Health probes BEFORE rate limiter so K8s never trips it.
  app.get('/health/live', (_req, res) => res.json({ status: 'ok' }));
  app.get('/health/ready', (_req, res) => res.json({ status: 'ready' }));

  // Prometheus scrape endpoint, separate from the API surface.
  app.get('/metrics', async (_req, res) => {
    res.set('Content-Type', prometheusClient.register.contentType);
    res.send(await prometheusClient.register.metrics());
  });

  // OpenAPI spec served as static yaml — clients can introspect the API.
  const specPath = path.join(__dirname, '..', 'openapi.yaml');
  app.get('/openapi.yaml', (_req, res) => {
    if (!fs.existsSync(specPath)) return res.status(404).send('not found');
    res.set('Content-Type', 'application/yaml');
    res.sendFile(specPath);
  });

  // Index endpoint advertising the available versions — Level 3 in action:
  // a client that knows only the root can discover everything via _links.
  app.get('/', (req, res) => {
    res.json({
      service: 'weather-hateoas',
      versions: ['v1', 'v2'],
      _links: {
        self: link(req, '/'),
        'v1-cities': link(req, '/api/v1/cities'),
        'v2-cities': link(req, '/api/v2/cities'),
        openapi: link(req, '/openapi.yaml', 'GET', 'OpenAPI specification'),
        health: link(req, '/health/ready'),
        metrics: link(req, '/metrics'),
      },
    });
  });

  // Rate limit only the API surface — health/metrics/spec are exempt.
  app.use('/api', rateLimitMiddleware());

  app.use('/api/v1', v1Router());
  app.use('/api/v2', v2Router());

  // 404 falls through to the error mapper as a generic not-found JSON.
  app.use((req, res) => {
    res.status(404).json({
      code: 'NOT_FOUND',
      message: `Resource ${req.path} does not exist.`,
      requestId: req.requestId,
    });
  });

  app.use(errorMapper());

  return app;
}
