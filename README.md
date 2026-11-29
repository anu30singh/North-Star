# NorthStar

NorthStar is an investigation-focused observability prototype for Node.js
services. It receives OpenTelemetry HTTP spans, turns them into request
analytics, detects basic service/route incidents, and presents the related
evidence in a dashboard.

NorthStar focuses on helping a developer answer:

- Which service and route are affected?
- How many requests are failing, and how slow are they?
- When did the behavior occur?
- Which trace IDs can I inspect?

It reports telemetry evidence; it does not automatically determine root cause.

## Features

- OTLP/HTTP trace ingestion
- HTTP request event extraction and DuckDB storage
- Request volume, error rate, average latency, and percentile metrics
- Basic threshold-based incident detection and deduplication
- Incident list/detail/status and trace evidence APIs
- React dashboard for overview, services, analytics, and incidents
- First-run local account setup, password login, and session logout
- Express demo service with configurable payment failures and latency
- Importable Postman collection and local environment

## Architecture

```text
Demo Express service
  └─ OpenTelemetry Node SDK
       └─ OTLP/HTTP
            └─ OpenTelemetry Collector
                 └─ NorthStar API
                      ├─ OTLP parsing and normalization
                      ├─ DuckDB request events and incidents
                      └─ Analytics and incident APIs
                           └─ React dashboard
```

## Technology

- Node.js and TypeScript
- Express
- OpenTelemetry SDK and Collector
- DuckDB
- React, Vite, and Recharts

## Requirements

- Node.js 20+
- npm
- OpenTelemetry Collector executable (`otelcol`) available on `PATH` for the
  end-to-end telemetry flow

This project runs directly on the host; Docker is not required.

### Install project dependencies

Each app has its own lockfile. If dependencies are not already present, install
them separately:

```powershell
Set-Location 'D:\North-Star\North-Star\app\api'
npm ci

Set-Location 'D:\North-Star\North-Star\app\demo-service'
npm ci

Set-Location 'D:\North-Star\North-Star\app\web'
npm ci
```

Review current dependency audit findings before installing or exposing these
development services. Earlier audits reported advisories in the API and demo
service dependency trees. This prototype is not intended for public or
production deployment.

## Run locally

Run each component in a separate PowerShell terminal. Start the API first, then
the Collector, demo service, and dashboard.

### 1. NorthStar API

```powershell
Set-Location 'D:\North-Star\North-Star\app\api'
npm run dev
```

The API listens on `http://localhost:4000`. By default, DuckDB data is stored
under `data\northstar-v2.duckdb` in the repository. Set `DATA_DIR` to override
the storage directory. The API binds to `127.0.0.1` by default.

On the first visit, choose **Get started** to create the one local account.
Use its email and password on subsequent visits. The dashboard uses an
HttpOnly session cookie that expires after 24 hours. Passwords are hashed with
Node.js `scrypt`; the database stores the salt and hash, not the password.

This local MVP does not send email and has no self-service password recovery.
Keep the DuckDB file backed up; losing the account password requires local
account recovery outside the app.

### 2. OpenTelemetry Collector

From the repository root:

```powershell
Set-Location 'D:\North-Star\North-Star'
otelcol --config .\otel-collector\config.yaml
```

The Collector listens for OTLP/HTTP on port `4318` and exports spans to
`http://localhost:4000/v1/traces`.

### 3. Demo service

```powershell
Set-Location 'D:\North-Star\North-Star\app\demo-service'
$env:PORT = "3000"
$env:OTEL_EXPORTER_OTLP_ENDPOINT = "http://localhost:4318/v1/traces"
$env:FAILURE_RATE = "20"
$env:FORCED_LATENCY_MS = "450"
npm run dev
```

`FAILURE_RATE` is the approximate percentage of payment requests that return
HTTP 500. `FORCED_LATENCY_MS` is the response delay. Set both to `0` to disable
the simulation.

### 4. Dashboard

```powershell
Set-Location 'D:\North-Star\North-Star\app\web'
npm run dev
```

Open `http://localhost:5173`.

### Generate demo traffic

With the demo service running, send requests to its payment endpoint. Simulated
HTTP 500 responses are expected when failures are enabled.

```powershell
1..25 | ForEach-Object {
    try {
        Invoke-WebRequest "http://localhost:3000/payments" -Method POST `
            -ContentType "application/json" -Body '{"amount":499}'
    } catch {
        Write-Output "Payment request returned an expected simulated failure."
    }
}
```

Refresh the dashboard to load the latest metrics.

## Postman

Import these files into Postman and select the **NorthStar Local** environment:

- `postman/NorthStar.postman_collection.json`
- `postman/NorthStar Local.postman_environment.json`

Run **Check first-time setup**, then **Create first local account** once, or
**Login** if the account already exists. Postman stores the HttpOnly cookie in
its cookie jar. Then run **API health** and **Ingest OTLP trace batch (creates
demo data)**. The sample sends six request spans directly to the API, stores
them in DuckDB, and may create an incident. This is a useful API/dashboard
demo, but it bypasses the Collector and demo service. The incident-list
request captures IDs used by the incident detail, evidence, status, and trace
requests.

## API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | API health check |
| `GET` | `/api/v1/auth/setup` | Check whether first-time account setup is required |
| `POST` | `/api/v1/auth/register` | Create the single local account; sets a session cookie |
| `POST` | `/api/v1/auth/login` | Verify email/password and start a session |
| `GET` | `/api/v1/auth/me` | Return the current authenticated account |
| `POST` | `/api/v1/auth/logout` | Revoke the current session and clear its cookie |
| `POST` | `/v1/traces` | Parse and store OTLP HTTP server spans |
| `POST` | `/v1/telemetry` | Authenticated compatibility endpoint; logs payloads but does not store request events |
| `GET` | `/api/v1/analytics/overview` | Overall request and latency metrics |
| `GET` | `/api/v1/analytics/requests` | Request counts grouped into five-minute buckets |
| `GET` | `/api/v1/services` | Services observed in stored request events |
| `GET` | `/api/v1/services/:serviceName/metrics` | Service metrics and route breakdown |
| `GET` | `/api/v1/incidents` | Active incidents |
| `GET` | `/api/v1/incidents/:id` | Incident details |
| `PATCH` | `/api/v1/incidents/:id/status` | Set status to `open`, `acknowledged`, or `resolved` |
| `GET` | `/api/v1/incidents/:id/evidence` | Incident record and related trace IDs |
| `GET` | `/api/v1/traces/:traceId` | Stored request events for a trace |

Analytics, service, and incident APIs require the session cookie. OTLP
`/v1/traces` remains available to the locally running Collector and is not
session-authenticated. Keep the API on a trusted local development environment.

## Project structure

```text
app/
  api/
    src/
      db/             DuckDB initialization, storage, and queries
      telemetry/      OTLP span parsing
      types/          Telemetry event types
      index.ts        API routes and incident detection
  demo-service/
    src/
      index.js        Demo Express endpoints
      instrumentation.js  OpenTelemetry SDK and exporter setup
  web/
    src/
      App.tsx         Dashboard pages and API integration
      App.css         Dashboard styling
otel-collector/
  config.yaml         Local OTLP receiver and API exporter
postman/
  NorthStar.postman_collection.json
  NorthStar Local.postman_environment.json
data/                 Local DuckDB files created at runtime
```

## Current MVP limitations

- Incident rules are hard-coded and evaluated against each incoming trace
  batch, rather than a configurable rolling time window.
- Detection requires at least three errors in a batch and triggers when the
  batch error rate is at least 5% or its P95 latency is at least 1000 ms.
- Active incidents are deduplicated by service and route.
- The dashboard is a local MVP and supports one local account per DuckDB
  database; it does not include multi-user access.
- Account recovery is manual; there is no email delivery or password reset
  flow.
- Root cause is not inferred automatically; the application presents
  telemetry evidence for a developer to investigate.
