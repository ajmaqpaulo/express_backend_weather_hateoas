/**
 * Domain errors with a stable code so the client can switch on it
 * regardless of the human-readable message. The error mapper middleware
 * translates each subclass to its proper HTTP status.
 */
export class DomainError extends Error {
  /**
   * @param {string} code
   * @param {string} message
   * @param {number} status
   */
  constructor(code, message, status) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export class ValidationError extends DomainError {
  /** @param {string} message @param {object} [details] */
  constructor(message, details) {
    super('VALIDATION_FAILED', message, 400);
    this.details = details;
  }
}

export class NotFoundError extends DomainError {
  /** @param {string} resource @param {string|number} id */
  constructor(resource, id) {
    super('NOT_FOUND', `${resource} ${id} not found`, 404);
    this.resource = resource;
    this.id = id;
  }
}

export class ConflictError extends DomainError {
  /** @param {string} message */
  constructor(message) {
    super('CONFLICT', message, 409);
  }
}

export class ServiceUnavailableError extends DomainError {
  /** @param {string} message */
  constructor(message) {
    super('SERVICE_UNAVAILABLE', message, 503);
  }
}
