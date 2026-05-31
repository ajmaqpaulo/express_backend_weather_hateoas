# express_backend_weather_hateoas

Weather-by-city REST API that demonstrates **REST Level 3 (HATEOAS)**,
**URL-path versioning** (`v1` + `v2` running side by side), and
**rate limiting**. Built on **Express.js** with **CockroachDB** (Postgres
wire-compatible) as the data layer.

> Companion frontend: **`vanilla_frontend_weather_hateoas`**

---

## What this service demonstrates

| Topic | Detail |
|---|---|
| HATEOAS | Every response contains a `_links` object. The client never hardcodes URLs — it enters at `/` and follows links from there |
| Versioning | `/api/v1/*` and `/api/v2/*` are mounted on the same process. `v1` returns flat fields; `v2` enriches with units, `feelsLike`, and forecast links — without breaking the v1 contract |
| OpenAPI | `openapi.yaml` documents both versions, served at `/openapi.yaml` |
| Rate limiting | In-memory sliding window per IP. Returns `429` with `X-RateLimit-*` headers when exceeded |
| Security | `helmet`, `compression`, strict input validation |
| Observability | `pino` JSON logger · `X-Request-Id` correlation via `pino-http` · Prometheus `/metrics` · `/health/live` + `/health/ready` |
| Data layer | Connection pool with explicit pool sizing · prepared statements · clean shutdown |

---

## Stack

- **Node.js** 20+
- **Express** 4
- **CockroachDB** 24 (wire-compatible with PostgreSQL — uses `pg`)
- **helmet · compression · cors**
- **pino + pino-http**
- **prom-client**

---

## Project layout

```
backend/
├── src/
│   ├── server.js              Bootstrap, banner, lifecycle, shutdown
│   ├── app.js                 Express app composition
│   ├── api/
│   │   ├── v1/                v1 routes and link generators
│   │   └── v2/                v2 routes (richer payloads + extra links)
│   ├── service/               Use cases (city lookup, forecast, etc.)
│   ├── data/
│   │   └── pool.js            pg pool factory + health probe
│   └── shared/
│       ├── config.js          Env loading + defaults
│       ├── logger.js          pino instance
│       └── rate-limit.js      In-memory sliding window
├── openapi.yaml               OpenAPI 3 spec served at /openapi.yaml
├── Dockerfile
└── package.json
```

---

## Requirements

- **Node.js 20+**
- **CockroachDB 24** (or any Postgres-compatible engine — Cockroach insecure mode
  works out of the box for local dev)
- Optional: Docker + Docker Compose

---

## Quick start (Docker)

The companion `docker-compose.yml` in the original monorepo brings up Cockroach
+ a one-shot init container + this service. Standalone:

```bash
docker build -t weather-hateoas-api:local .
docker run --rm -p 3050:3050 \
  -e PGHOST=host.docker.internal -e PGPORT=26257 \
  -e PGUSER=root -e PGDATABASE=weather -e PGSSL=false \
  weather-hateoas-api:local
```

---

## Quick start (native)

```bash
# 1) Start Cockroach (insecure) for local dev
docker run -d --name weather-cockroach -p 26257:26257 \
  cockroachdb/cockroach:v24.2.5 \
  start-single-node --insecure --advertise-addr=localhost:26257

# Create the application database
docker exec weather-cockroach /cockroach/cockroach sql --insecure \
  --host=localhost:26257 -e "CREATE DATABASE IF NOT EXISTS weather;"

# 2) Install and run
npm install
PORT=3050 PGHOST=localhost PGPORT=26257 PGUSER=root \
PGDATABASE=weather PGSSL=false \
npm run dev
```

The API listens on `http://localhost:3050` and reloads on file changes
(`node --watch`).

---

## Configuration

| Var | Default | Purpose |
|---|---|---|
| `PORT` | `3050` | HTTP port |
| `PGHOST` | (required) | Postgres host |
| `PGPORT` | `26257` | Postgres port |
| `PGUSER` | `root` | DB user |
| `PGPASSWORD` | (empty) | DB password (Cockroach insecure mode = empty) |
| `PGDATABASE` | `weather` | DB name |
| `PGSSL` | `false` | Enable TLS to DB |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Sliding window length |
| `RATE_LIMIT_MAX` | `60` | Requests per window per IP |

---

## Endpoints

Entry point is `/`. From there, follow `_links`.

| Method | Path | Notes |
|---|---|---|
| `GET` | `/` | Service root — `_links` to versions and OpenAPI spec |
| `GET` | `/api/v1/cities` | List cities (v1 flat fields) |
| `GET` | `/api/v1/cities/{slug}` | Single city — link to current weather |
| `GET` | `/api/v1/cities/{slug}/weather` | Current temp, condition |
| `GET` | `/api/v2/cities` | List cities (v2 with units, links to forecast) |
| `GET` | `/api/v2/cities/{slug}` | Single city with richer envelope |
| `GET` | `/api/v2/cities/{slug}/weather` | Current weather + `feelsLike` |
| `GET` | `/api/v2/cities/{slug}/forecast` | 5-day forecast |
| `GET` | `/openapi.yaml` | OpenAPI 3 spec for both versions |
| `GET` | `/health/live` | Liveness |
| `GET` | `/health/ready` | Readiness (pings DB) |
| `GET` | `/metrics` | Prometheus scrape |

Rate-limited routes respond with:

```
429 Too Many Requests
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 1780201234
```

---

## Tests

```bash
npm test         # if a test runner is configured
```

---

## License

MIT — see `LICENSE`.

## Author

Paulo Andrade
