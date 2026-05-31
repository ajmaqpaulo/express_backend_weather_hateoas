import { randomBytes } from 'node:crypto';

const HEADER = 'x-request-id';

/**
 * Express middleware that accepts an X-Request-Id from the client (e.g. an
 * upstream proxy) or mints a short hex id when missing. Sets the same value
 * on the response so the caller can correlate logs and traces.
 */
export function correlationMiddleware() {
  return (req, res, next) => {
    let id = req.headers[HEADER];
    if (typeof id !== 'string' || id.length === 0) {
      id = randomBytes(8).toString('hex');
    }
    req.requestId = id;
    res.setHeader('X-Request-Id', id);
    next();
  };
}
