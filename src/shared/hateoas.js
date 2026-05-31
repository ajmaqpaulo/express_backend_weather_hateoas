import { config } from './config.js';

/**
 * Builds absolute URLs and HATEOAS link maps. Knowing how to build links
 * is the only place that knows the URL shape — handlers do not concatenate
 * paths by hand. That is how the API stays Level 3: clients follow links,
 * server owns the URLs.
 */

/**
 * @param {import('express').Request} req
 * @returns {string}  e.g. "https://api.weather.dev"
 */
export function baseUrl(req) {
  if (config.publicBaseUrl) return config.publicBaseUrl;
  const proto = (req.headers['x-forwarded-proto'] ?? req.protocol) + '';
  const host = (req.headers['x-forwarded-host'] ?? req.get('host')) + '';
  return `${proto}://${host}`;
}

/**
 * @param {import('express').Request} req
 * @param {string} path  relative path, must start with "/"
 * @param {string} [method]
 * @param {string} [title]
 */
export function link(req, path, method = 'GET', title) {
  const obj = { href: baseUrl(req) + path };
  if (method !== 'GET') obj.method = method;
  if (title) obj.title = title;
  return obj;
}

/**
 * Cities collection links: self + each item's self + (in v2) curies/docs.
 * @param {import('express').Request} req
 * @param {'v1' | 'v2'} version
 */
export function citiesCollectionLinks(req, version) {
  const links = {
    self: link(req, `/api/${version}/cities`),
    docs: link(req, '/openapi.yaml', 'GET', 'OpenAPI specification'),
  };
  if (version === 'v2') {
    links.create = link(req, '/api/v2/cities', 'POST', 'Create a city');
  }
  return links;
}

/**
 * Per-city link map.
 * @param {import('express').Request} req
 * @param {{id:number}} city
 * @param {'v1' | 'v2'} version
 */
export function cityLinks(req, city, version) {
  return {
    self: link(req, `/api/${version}/cities/${city.id}`),
    forecast: link(req, `/api/${version}/cities/${city.id}/forecast`),
    observations: link(req, `/api/${version}/cities/${city.id}/observations`),
    collection: link(req, `/api/${version}/cities`),
  };
}

/**
 * Pagination link map for offset-based responses (v1).
 * @param {import('express').Request} req
 * @param {string} basePath
 * @param {{ page: number, size: number, total: number }} pageInfo
 */
export function offsetPaginationLinks(req, basePath, pageInfo) {
  const links = {
    self: link(req, `${basePath}?page=${pageInfo.page}&size=${pageInfo.size}`),
    first: link(req, `${basePath}?page=1&size=${pageInfo.size}`),
  };
  const totalPages = Math.max(1, Math.ceil(pageInfo.total / pageInfo.size));
  links.last = link(req, `${basePath}?page=${totalPages}&size=${pageInfo.size}`);
  if (pageInfo.page > 1) {
    links.prev = link(req, `${basePath}?page=${pageInfo.page - 1}&size=${pageInfo.size}`);
  }
  if (pageInfo.page < totalPages) {
    links.next = link(req, `${basePath}?page=${pageInfo.page + 1}&size=${pageInfo.size}`);
  }
  return links;
}

/**
 * Pagination link map for cursor-based responses (v2).
 * @param {import('express').Request} req
 * @param {string} basePath
 * @param {{ limit: number, nextCursor?: string, prevCursor?: string }} cursors
 */
export function cursorPaginationLinks(req, basePath, cursors) {
  const links = {
    self: link(req, `${basePath}?limit=${cursors.limit}`),
  };
  if (cursors.nextCursor) {
    links.next = link(req,
      `${basePath}?limit=${cursors.limit}&cursor=${encodeURIComponent(cursors.nextCursor)}`);
  }
  if (cursors.prevCursor) {
    links.prev = link(req,
      `${basePath}?limit=${cursors.limit}&cursor=${encodeURIComponent(cursors.prevCursor)}`);
  }
  return links;
}
