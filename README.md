# API Sentinel — API Health Monitoring & Contract Testing

A local-first MVP built with React, TypeScript, Vite, Express, Prisma, and PostgreSQL.

## Features in this MVP
- Register, edit, inspect, and delete HTTP/HTTPS endpoints.
- Configure expected status code, timeout, and monitoring interval.
- Manually execute checks and store status, latency, timestamp, and error details.
- View recent check history and endpoint health.
- Periodic checks with per-endpoint overlap prevention.
- Vitest + Supertest backend API tests.
- Basic Playwright browser test scaffold.
- URL/DNS safeguards: only HTTP/HTTPS; no credentials in URLs; no redirects followed; IPv4 DNS answers must be public; resolved IPv4 addresses are pinned for the request to reduce DNS-rebinding risk.

## Important security scope
This is a portfolio/local MVP, not a production security certification. The initial monitor intentionally supports only public IPv4 destinations. It rejects localhost, private/reserved IPv4 ranges, IPv6 destinations, IP-literal URLs, and DNS results that include any non-public IPv4 address. Requests do not follow redirects, so a public endpoint cannot redirect the monitor into a private network. Reassess egress controls, DNS behavior, network-layer restrictions, rate limiting, authentication, and abuse controls before exposing this service to the internet.

Arbitrary headers, credentials, AWS integrations, and response-body JSON Schema validation are not included.

## Prerequisites
- Node.js 20+ (Node 22 LTS recommended)
- npm
- Docker Desktop with Docker Compose
- Git (optional)

## Quick start (Windows PowerShell)
Run each command from the project root.

1. Create your local environment file:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Start PostgreSQL:
   ```powershell
   docker compose up -d postgres
   docker compose ps
   ```
3. Install dependencies:
   ```powershell
   npm install
   ```
4. Generate Prisma Client and apply the initial migration/schema:
   ```powershell
   npm run db:generate
   npm run db:push
   ```
5. Start the frontend and backend:
   ```powershell
   npm run dev
   ```
6. Open the Vite URL printed in the terminal (usually http://localhost:5173).

The backend runs at http://localhost:5000. Health endpoint: http://localhost:5000/api/health.

## Run tests
```powershell
npm test
```
Run Playwright after installing its browser:
```powershell
npx playwright install chromium
npm run test:e2e
```

## Environment variables
See `.env.example`. Do not commit `.env`.

## Troubleshooting
- If Docker cannot start, open Docker Desktop and retry `docker info`.
- If port 5432 is occupied, change the host-side mapping in `docker-compose.yml` and update `DATABASE_URL` in `.env`.
- If port 5000 or 5173 is occupied, stop the conflicting process or adjust the relevant configuration.
- If a check fails, open the endpoint's history panel to inspect the error. The target must be reachable from the machine running the backend and resolve to a public IPv4 address.
- `db:push` is convenient for this first local MVP. Before a production release, replace it with committed Prisma migrations and a reviewed migration workflow.

## Architecture
- `apps/api`: REST API, URL safety checks, monitoring engine, scheduler.
- `apps/web`: React dashboard.
- `prisma/schema.prisma`: PostgreSQL data model.
- Root npm workspaces coordinate commands.

## Current MVP limitations
- No authentication; bind this local development app to a trusted machine only.
- No alerting, multi-user tenancy, retries, or uptime SLA calculations.
- Browser E2E test is a smoke-test scaffold and requires the app to be running.
