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

This project runs directly on the host.

<img width="1803" height="919" alt="{83D0F6F9-8ED9-41A9-9C69-9AB3C1E66712}" src="https://github.com/user-attachments/assets/4e720177-9915-49d0-a47e-49773a1e053a" />

<img width="1822" height="840" alt="{558B8CC5-64D9-4208-9C0F-FAD51B965B5B}" src="https://github.com/user-attachments/assets/251b32dd-43a4-4f52-9abe-65a6fb9989f9" />


<img width="1470" height="920" alt="{06A384E5-5F9A-4FE8-B2E6-DDA1E682BC30}" src="https://github.com/user-attachments/assets/8bbf0d54-7e51-4a12-8db9-497c090ef4a2" />

<img width="1858" height="933" alt="{601BBD92-2028-4373-9FD4-A885523C50B6}" src="https://github.com/user-attachments/assets/8ab7faf8-c0ed-45b3-b1b4-ed7af583756c" />



<img width="1827" height="920" alt="{CC631FE7-1BDE-41EC-ADFA-70124320CA9F}" src="https://github.com/user-attachments/assets/a88ac017-6798-4698-b941-1968e4e6f006" />


## Postman

Import these files into Postman and select the **NorthStar Local** environment:

- `postman/NorthStar.postman_collection.json`
- `postman/NorthStar Local.postman_environment.json`

Run **Check first-time setup**, then **Create first local account** once, or
**Login** if the account already exists. Postman stores the HttpOnly cookie in
its cookie jar. Then run **API health** and **Ingest OTLP trace batch (creates
demo data)**. The sample sends six request spans directly to the API, stores
them in DuckDB, and may create an incident.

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

- Detection requires at least three errors in a batch and triggers when the
  batch error rate is at least 5% or its P95 latency is at least 1000 ms.
- Active incidents are deduplicated by service and route.
- The dashboard is a local MVP and supports one local account per DuckDB
  database.
- Root cause is not inferred automatically; the application presents
  telemetry evidence for a developer to investigate.
