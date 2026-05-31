import client from 'prom-client';

client.collectDefaultMetrics({ prefix: 'weather_' });

export const httpRequests = new client.Counter({
  name: 'weather_http_requests_total',
  help: 'Total HTTP requests handled',
  labelNames: ['method', 'route', 'version', 'status'],
});

export const httpDuration = new client.Histogram({
  name: 'weather_http_request_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'version'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
});

export const rateLimitHits = new client.Counter({
  name: 'weather_rate_limit_hits_total',
  help: 'Number of requests rejected by the rate limiter',
});

export const dbDuration = new client.Histogram({
  name: 'weather_db_query_seconds',
  help: 'Database query duration (CockroachDB)',
  labelNames: ['op'],
  buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 1, 5],
});

/** Express middleware that wires the histogram + counter for every request. */
export function metricsMiddleware(version) {
  return (req, res, next) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const elapsedNs = Number(process.hrtime.bigint() - start);
      const seconds = elapsedNs / 1e9;
      const route = req.route?.path ?? req.path;
      const labels = { method: req.method, route, version };
      httpDuration.observe(labels, seconds);
      httpRequests.inc({ ...labels, status: String(res.statusCode) });
      if (res.statusCode === 429) rateLimitHits.inc();
    });
    next();
  };
}

export { client as prometheusClient };
