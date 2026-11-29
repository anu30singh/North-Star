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
the storage directory.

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

Run **API health**, then **Ingest OTLP trace batch (creates demo data)**. The
sample sends six request spans directly to the API, stores them in DuckDB, and
may create an incident. This is a useful API/dashboard demo, but it bypasses
the Collector and demo service. The incident-list request captures IDs used by
the incident detail, evidence, status, and trace requests.

## API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | API health check |
| `POST` | `/v1/traces` | Parse and store OTLP HTTP server spans |
| `POST` | `/v1/telemetry` | Compatibility endpoint; acknowledges/logs payloads but does not store request events |
| `GET` | `/api/v1/analytics/overview` | Overall request and latency metrics |
| `GET` | `/api/v1/analytics/requests` | Request counts grouped into five-minute buckets |
| `GET` | `/api/v1/services` | Services observed in stored request events |
| `GET` | `/api/v1/services/:serviceName/metrics` | Service metrics and route breakdown |
| `GET` | `/api/v1/incidents` | Active incidents |
| `GET` | `/api/v1/incidents/:id` | Incident details |
| `PATCH` | `/api/v1/incidents/:id/status` | Set status to `open`, `acknowledged`, or `resolved` |
| `GET` | `/api/v1/incidents/:id/evidence` | Incident record and related trace IDs |
| `GET` | `/api/v1/traces/:traceId` | Stored request events for a trace |

The API currently has no authentication. Keep it on a trusted local development
environment.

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
- The dashboard is a local MVP and does not include authentication or
  multi-user access.
- Root cause is not inferred automatically; the application presents
  telemetry evidence for a developer to investigate.
