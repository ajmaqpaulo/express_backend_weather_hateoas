import pino from 'pino';

/**
 * Structured logger. In production we emit pure JSON to stdout for
 * Promtail/Loki to scrape. Locally we keep the same format — easier
 * to spot regressions in how fields are emitted.
 */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  base: { service: 'weather-hateoas' },
  formatters: {
    level: (label) => ({ level: label }),
  },
});
