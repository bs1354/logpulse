```
╔═══════════════════════════════════════════════════════════╗
║  LogPulse — log intelligence API + observability UI     ║
╚═══════════════════════════════════════════════════════════╝
```

![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)
![Angular](https://img.shields.io/badge/Angular-21-DD0031?logo=angular&logoColor=white)
![Node](https://img.shields.io/badge/Node-20+-339933?logo=nodedotjs&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Build](https://img.shields.io/badge/build-passing-success)

## Overview

**LogPulse** is a full-stack reference implementation for **ingesting structured application logs**, **detecting operational anomalies with deterministic rules**, and **optionally enriching findings with LLM-generated SRE-style narratives**. It exists to demonstrate how teams can combine rule-based detection (fast, explainable) with AI-assisted triage (contextual, actionable) in a single TypeScript codebase—without standing up a full observability vendor stack. The problem it models: **high-cardinality log streams** where humans need **risk signals**, **service-level attribution**, and **guided next steps** before opening a war room.

## Features

- **Log ingestion** — Single and batch POST endpoints with validation; in-memory store with sliding retention (10k entries).
- **Anomaly detection engine** — Five rule types: timeout spikes, auth-failure bursts, error-rate spikes, suspicious user-critical patterns, and latency degradation (p95).
- **AI-powered analysis** — OpenAI **GPT-4o-mini** via Chat Completions when `OPENAI_API_KEY` is set; **deterministic mock narrative** when no key (offline CI, demos).
- **Real-time dashboard** — KPIs, Chart.js visualizations (line / doughnut / bar), periodic refresh, simulate-load and run-analysis actions.
- **Severity-tagged log viewer** — Material table, multi-filter (level, service, date range, search), pagination, expandable JSON detail.
- **Docker Compose** — Backend + nginx-served Angular frontend with `/api` reverse proxy (same-origin in production).
- **TypeScript end-to-end** — Strict TS on the API; Angular standalone components on the UI.

## Architecture

```mermaid
flowchart LR
  subgraph clients [Clients]
    Browser[Browser]
  end

  subgraph ui [Frontend]
    NG[Angular + Material]
    Charts[Chart.js / ng2-charts]
    NG --> Charts
  end

  subgraph edge [Edge optional]
    Nginx[nginx :80]
  end

  subgraph api [Backend]
    Express[Express 5]
    Store[(In-memory log store)]
    Rules[Anomaly detector]
    LLM[AI analyzer OpenAI or mock]
    Express --> Store
    Express --> Rules
    Express --> LLM
  end

  Browser --> NG
  Browser --> Nginx
  Nginx -->|"/api/*"| Express
  NG -->|dev: CORS / prod: same-origin /api| Express
```

**ASCII (compact)**

```
┌─────────────┐     HTTP/JSON      ┌──────────────┐     ┌─────────────────┐
│   Angular   │ ◄──────────────► │   Express    │────►│  Log store      │
│  Dashboard  │    /api/logs      │  + routes    │     │  (Map, capped)  │
│  Log viewer │    /api/analysis  │  + validate  │     └────────┬────────┘
│  Analysis   │                   │              │              │
└─────────────┘                   └──────┬───────┘              │
                                         │                     ▼
                                         │              ┌─────────────────┐
                                         └─────────────►│ Anomaly + AI    │
                                                        └─────────────────┘
```

## Tech stack

| Layer        | Technology                                      | Purpose |
| ------------ | ----------------------------------------------- | ------- |
| UI           | Angular 21, Angular Material, RxJS, signals     | SPA shell, tables, dialogs, routing |
| Charts       | Chart.js, ng2-charts                            | Dashboard time series and distributions |
| API          | Express 5, express-validator, helmet, cors    | REST API, validation, security headers |
| Intelligence | Custom rules + OpenAI Node SDK (`gpt-4o-mini`) | Anomaly report + optional LLM insight |
| Runtime      | Node.js 20+                                     | Backend execution |
| Packaging    | Docker, docker-compose, multi-stage images      | Reproducible deploy, nginx static + API proxy |
| Tooling      | TypeScript 5, Jest, Supertest, Vitest (ng test) | Types, API and unit tests |

## Getting started

### Prerequisites

- **Node.js** 20+
- **npm** (or compatible client)
- **Docker** & **Docker Compose** (for containerized run)
- **Angular CLI** (optional; `npx ng` works without global install)

### Clone and install

```bash
git clone <repository-url> logpulse
cd logpulse
npm install --prefix backend
npm install --prefix frontend
```

### Environment

Copy the root example and create backend env for Docker or local secrets:

```bash
cp .env.example .env
cp backend/.env.example backend/.env   # if using docker-compose env_file
```

| Variable            | Role |
| ------------------- | ---- |
| `OPENAI_API_KEY`    | Enables live GPT-4o-mini analysis; omit for mock mode |
| `NODE_ENV`          | Typical: `development` locally, `production` in containers |
| `PORT`              | API port (default **3001**) |

Backend also honors **`CORS_ORIGIN`** when set (e.g. `http://localhost:4200` in compose).

### Run locally (development)

Terminal 1 — API (default port **3001**):

```bash
cd backend
npm run dev
```

Terminal 2 — UI (dev server, proxies to API in typical setups via `environment.ts` → `http://localhost:3001`):

```bash
cd frontend
npx ng serve
```

Open the app URL printed by the CLI (often `http://localhost:4200`).

### Run with Docker

From the repository root:

```bash
cp backend/.env.example backend/.env   # ensure env file exists for compose
docker compose build
docker compose up -d
```

- **Frontend (nginx):** `http://localhost:4200` (mapped to container port 80; `/api` proxied to backend)
- **Backend (direct):** `http://localhost:3001`

## API reference

| Method   | Endpoint                 | Description |
| -------- | ------------------------ | ----------- |
| `POST`   | `/api/logs`              | Ingest one log entry (validated body); returns `202` with `id`. |
| `POST`   | `/api/logs/batch`        | Ingest up to 100 logs in one array; returns `202` with `count`. |
| `GET`    | `/api/logs`              | Query logs (`level`, `service`, `from`, `to`, `search`, `limit`); returns `logs` + `count`. |
| `GET`    | `/api/logs/stats`       | Aggregate stats: totals, `byLevel`, `byService`, `recentErrorRate`. |
| `DELETE` | `/api/logs`              | Clear all stored logs. |
| `GET`    | `/api/analysis`          | Run anomaly detection on full store + attach **`aiInsight`** (LLM or mock). |
| `GET`    | `/api/analysis/anomalies`| Same detection **without** calling the LLM; snapshot for dashboards. |
| `POST`   | `/api/analysis/simulate` | Insert 50–200 mock logs (mixed normal/anomalous); returns `inserted`. |

**Health:** `GET /health` — liveness JSON for orchestration.

## Anomaly detection (five rules)

Rules operate on the **current in-memory** log set (newest-first windows where applicable):

1. **TIMEOUT_SPIKE** — More than five entries with `durationMs > 5000` in any **5-minute** sliding window **per service**.
2. **AUTH_FAILURE_BURST** — More than ten **error/critical** logs whose message matches **auth** or **unauthorized** (case-insensitive) in any **10-minute** window (cross-service).
3. **ERROR_RATE_SPIKE** — In any **5-minute** window **per service**, if at least four entries exist and **error+critical / total > 25%**, flag a spike.
4. **SUSPICIOUS_PATTERN** — Same `userId` with more than three **critical** logs in **15 minutes**.
5. **LATENCY_DEGRADATION** — **p95** of `durationMs` over the last **100** entries with duration **per service** exceeds **3000 ms**.

Each finding includes **severity**, **affected service**, **count**, and **window length** (minutes). A composite **risk score** (0–100) summarizes the report.

## AI analysis

- **With `OPENAI_API_KEY`:** The service calls **`chat.completions.create`** with model **`gpt-4o-mini`**, system prompt as senior SRE, user payload = anomaly summary + risk score + top error/critical log lines.
- **Without a key:** Returns a **deterministic mock paragraph** derived from anomaly types and services (suitable for CI and air-gapped demos). API failures from OpenAI fall back to the same mock text.

## Testing

**Backend** (Jest + Supertest, coverage configured):

```bash
cd backend
npm test
# or with coverage report under backend/coverage/
npx jest --coverage
```

**Frontend** (Angular unit test builder + Vitest):

```bash
cd frontend
npx ng test --no-watch
```

## Project structure (trimmed)

```
logpulse/
├── .env.example
├── docker-compose.yml
├── README.md
├── backend/
│   ├── Dockerfile
│   ├── jest.config.js
│   ├── package.json
│   ├── seed/
│   │   └── sample-logs.json
│   ├── src/
│   │   ├── app.ts
│   │   ├── server.ts
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   └── tests/
│       ├── anomaly-detector.test.ts
│       ├── logs.controller.test.ts
│       └── ...
└── frontend/
    ├── Dockerfile
    ├── nginx.conf
    ├── angular.json
    ├── package.json
    └── src/
        ├── app/
        │   ├── core/
        │   ├── features/
        │   │   ├── dashboard/
        │   │   ├── log-viewer/
        │   │   └── analysis/
        │   └── shared/
        └── environments/
```

## What this demonstrates

- **Distributed-style log analysis** — Centralized ingestion API, service-scoped metrics, and time-windowed reasoning over a shared stream.
- **Rule-based anomaly detection** — Explicit thresholds and sliding windows; outputs are inspectable and regression-testable without a black-box model.
- **AI integration patterns** — Optional LLM path with **graceful degradation** (mock + error fallback), keeping batch cost bounded (`gpt-4o-mini`) and secrets out of the default path.
- **Observability-oriented UI** — KPIs, charts, severity semantics, and drill-down that mirror how on-call engineers triage incidents.
- **TypeScript full-stack** — Shared mental model from DTOs to UI models; strict compilation on the server; componentized Angular client.
- **Containerization** — Multi-stage Node build for the API, static Angular behind nginx with **same-origin `/api` proxy**, health checks, and compose orchestration suitable for portfolio or interview walkthroughs.

---

*LogPulse is a demonstration project; swap the in-memory store for a real database or stream processor when moving beyond prototypes.*
