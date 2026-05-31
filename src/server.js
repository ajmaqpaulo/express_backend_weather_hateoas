import { buildApp } from './app.js';
import { config } from './shared/config.js';
import { logger } from './shared/logger.js';
import { printBanner } from './shared/banner.js';
import { initPool, closePool } from './data/pool.js';
import { ensureSchema } from './data/schema.js';

printBanner('05 . weather-hateoas . Express . CockroachDB . REST Level 3 . v1 + v2');

let server;

async function start() {
  await initPool();
  await ensureSchema();

  const app = buildApp();
  server = app.listen(config.port, () => {
    logger.info({ port: config.port }, 'listening');
  });

  // Graceful shutdown: close the HTTP server first so existing connections
  // can finish; then drain the pg pool. K8s sends SIGTERM, Docker too.
  const stop = async (sig) => {
    logger.info({ sig }, 'shutting down');
    const timeoutId = setTimeout(() => {
      logger.error('forcing exit after timeout');
      process.exit(1);
    }, config.shutdownTimeoutMs);

    try {
      if (server) {
        await new Promise((resolve, reject) =>
          server.close((err) => (err ? reject(err) : resolve())));
      }
      await closePool();
      clearTimeout(timeoutId);
      logger.info('shutdown complete');
      process.exit(0);
    } catch (err) {
      logger.error({ err }, 'shutdown error');
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => void stop('SIGTERM'));
  process.on('SIGINT', () => void stop('SIGINT'));
}

start().catch((err) => {
  logger.error({ err: { message: err.message, stack: err.stack } }, 'fatal boot error');
  process.exit(1);
});
