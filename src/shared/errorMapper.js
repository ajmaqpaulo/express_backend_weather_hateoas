import { DomainError } from './errors.js';
import { logger } from './logger.js';

/**
 * Centralized error middleware: domain errors become their declared HTTP
 * status with a stable code, anything else becomes a sanitized 500 plus a
 * server-side log line carrying the request id for triage.
 */
export function errorMapper() {
  return (err, req, res, next) => {
    if (res.headersSent) return next(err);

    if (err instanceof DomainError) {
      return res.status(err.status).json({
        code: err.code,
        message: err.message,
        details: err.details,
        requestId: req.requestId,
      });
    }

    logger.error({
      err: { message: err.message, stack: err.stack, name: err.name },
      requestId: req.requestId,
      route: req.path,
      method: req.method,
    }, 'unhandled error');

    res.status(500).json({
      code: 'INTERNAL',
      message: 'An unexpected error occurred.',
      requestId: req.requestId,
    });
  };
}

/**
 * Wraps an async handler so any thrown error is forwarded to errorMapper.
 * Without this, an async throw bypasses Express error middleware and the
 * request hangs.
 *
 * @template {import('express').RequestHandler} H
 * @param {H} handler
 * @returns {import('express').RequestHandler}
 */
export function asyncRoute(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}
