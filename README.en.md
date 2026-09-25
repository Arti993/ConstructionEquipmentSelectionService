# ConstructionEquipmentSelectionService — construction equipment proposals

[![Checks](https://github.com/Arti993/ConstructionEquipmentSelectionService/actions/workflows/check.yml/badge.svg)](https://github.com/Arti993/ConstructionEquipmentSelectionService/actions/workflows/check.yml)

[Русский](README.md)

Import an equipment request, verify specifications, set delivery and commercial terms, and export a DOCX or CSV proposal. The sample catalogue has 118 synthetic products across 12 construction equipment categories.

## Matching rules

Engine type, rated power, voltage, phases, capacity, flow, pressure, force, mass and configuration are checked independently. A 230 V machine is never silently replaced by a 400 V variant. Ratings are exact; a larger machine is not automatically compatible. Ranges, conflicting values and maximum-power claims require review. Watts, cubic metres per minute and MPa are converted explicitly.

An explicit BQ-0001 SKU still checks additional supplied specifications and unit. Missing critical attributes require review. Multiple configurations require confirmation. Product prices and candidates are snapshots of the proposal's catalogue version. Retrieval and LLM output cannot assign prices.

## Run locally

Node.js 24+:

```sh
npm ci
npm run setup
npm run dev
```

Open http://127.0.0.1:3000/app. Dev starts the web app and worker. SQLite uses .data/construction-equipment-selection-service.sqlite; no external credentials are needed. Russian and English workspace controls are available.

## Workflow

- Import TXT, CSV, TSV, all Excel worksheets, or Word tables (8 MB / 1000 rows).
- Whole pieces or sets; integer kopecks with explicit rounding.
- Discount equipment first, add delivery, then apply the configured tax. Default tax is zero.
- Save lead time (0–365 days), validity (1–90 days), catalogue snapshots and an audit log.
- Restore catalogue versions without changing saved proposals.
- Isolated guest workspaces and password-based accounts with signed session cookies.
- Durable jobs, idempotency keys, atomic batches of 50 rows and recovery.
- LangGraph tool routing, optional PostgreSQL/pgvector retrieval, MCP, n8n events and monitoring.

All prices are demonstration data. Unpriced rows are excluded from totals and make exports drafts. Exports are blocked while a job is still processing.

## Verification

```sh
npm run typecheck
npm test
npm run eval
npm run build
```

Run npm run smoke against a local app with its worker running. TEST_BASE_URL selects another local port. It creates its own fixtures. The 24-case evaluation covers supply, configurations, unit conversions and incomplete specifications. CI does not invoke paid APIs or notifications.

## Integrations and deployment

See .env.example. PostgreSQL uses DATABASE_URL and MIGRATION_DATABASE_URL; run npm run db:migrate. Optional indexing: npm run rag:index -- WORKSPACE_ID with EMBEDDING_API_KEY (1024 dimensions). The session endpoint returns workspace ID. Reindex after catalogue changes. Search falls back to lexical retrieval when external settings are absent.

LLM_API_KEY enables the optional model router. The model selects one read-only tool and code renders its result. Tracing is disabled by default.

MCP uses POST /api/mcp with a bearer MCP_API_KEY bound to MCP_WORKSPACE_ID. It supports catalogue search, job creation, job status and five-minute export links. OAuth is not implemented.

The n8n workflow template is inactive. Configure its webhook and token before running npm run notify. npm run monitor checks health and optionally emits alerts. Scheduled GitHub monitoring is disabled until ENABLE_MONITOR is set.

Production: npm run build, npm start and a separate npm run worker. Use HTTPS, a persistent SESSION_SECRET, canonical APP_ORIGIN, persistent storage, backups and request limits. SQLite is suitable for a single instance with ALLOW_LOCAL_STORAGE=1; use PostgreSQL for multiple instances. See [architecture](docs/ARCHITECTURE.md), [API](docs/API.md), [Gitflow](docs/GITFLOW.md) and [security](SECURITY.md).
