# Blades Crew

A tournament management Progressive Web App (PWA) for Beyblade communities. Players manage a personal inventory of parts, build combos, join tournaments and follow results in real time, while administrators create tournaments, generate brackets and record round results.

The repository is a monorepo with a NestJS REST + WebSocket backend, a React + Vite PWA frontend, PostgreSQL (Prisma) for persistence and MinIO for image storage.

## Table of Contents

- [Main Features](#main-features)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Environment Variables](#environment-variables)
- [Installation and Setup](#installation-and-setup)
- [Docker / Docker Compose](#docker--docker-compose)
- [Development Workflow](#development-workflow)
- [Testing](#testing)
- [Production Deployment](#production-deployment)
- [Screenshots](#screenshots)
- [Project Links](#project-links)

## Main Features

- **Authentication and roles:** registration and login (username or email) with JWT; roles `SUPER_ADMIN`, `ADMIN` and `USER` enforced by guards.
- **Inventory:** each user owns blades, rackets and bits, created from an official catalog managed by administrators; images are stored in MinIO via presigned uploads.
- **Combos:** a combo is built from one blade, one racket and one bit.
- **Tournaments:** four formats, `ROUND_ROBIN`, `SINGLE_ELIMINATION`, `GROUPS_ELIMINATION` (groups followed by knockout) and `SWISS` (with top cut); status flow `PENDING` → `ACTIVE` → `COMPLETED`; registration with combos; private tournaments are covered by the test suite.
- **Matches and rounds:** administrators submit rounds (`SPIN`, `OVER`, `BURST`, `EXTREME` outcomes); scoring is computed on the backend. Standings and statistics are updated by the server.
- **Real-time updates:** a Socket.IO gateway publishes tournament, bracket, standings, match, round and score events to tournament rooms.
- **Statistics:** per-user, per-combo and per-blade statistics.
- **Missions and badges:** daily, weekly and tournament missions evaluated by a mission engine, plus user badges.
- **Avatars and notifications:** selectable avatars, in-app notifications and push notifications through Firebase Cloud Messaging.
- **PWA:** installable app (manifest, icons, service worker) with an in-app prompt when a new version is available.

## Technology Stack

| Layer | Technologies |
|-------|--------------|
| Backend | NestJS 11, TypeScript, Prisma 6, Passport JWT, bcrypt, class-validator, Socket.IO (`@nestjs/websockets`), `@nestjs/serve-static`, MinIO client, Firebase Admin |
| Database | PostgreSQL 15 |
| Storage | MinIO (S3-compatible) |
| Frontend | React 18, Vite 5, TypeScript, React Router 6, Axios, Firebase (messaging), FontAwesome, `vite-plugin-pwa` |
| Testing | Jest and Supertest (backend), Vitest and Testing Library (frontend) |
| Infrastructure | Docker (multi-stage build), Docker Compose, GitHub Actions |

## Architecture

```
   Browser (React PWA) ──HTTP /api/*──▶ ┌──────────────────────────┐
          │                              │ NestJS backend           │──▶ PostgreSQL (Prisma)
          └────── Socket.IO ───────────▶ │  REST + WebSocket gateway│──▶ MinIO (images)
                                         │  serves built frontend   │──▶ Firebase Cloud Messaging
                                         └──────────────────────────┘
```

- All REST routes use the global `/api` prefix. Request bodies are validated globally (whitelist, forbid unknown properties, transform).
- In the production image, the frontend is built in a separate stage and served as static files by the NestJS backend (`ServeStaticModule`, excluding `/api/*`), so a single container serves both the API and the UI.
- Business rules (scoring, bracket generation, standings, statistics, missions) live in the backend; the frontend only renders and submits data.
- Backend feature modules: `auth`, `users`, `blades`, `rackets`, `bits`, `catalog`, `combos`, `tournaments`, `matches`, `rounds`, `stats`, `missions`, `notifications`, `avatars`, `upload`, `storage`, `gateway`, `prisma`.
- Main database models (`backend/prisma/schema.prisma`): `User`, `Blade`, `Racket`, `Bit`, `Combo`, `BladeCatalog`, `RacketCatalog`, `BitCatalog`, `Tournament`, `TournamentRegistration`, `TournamentStanding`, `Match`, `Round`, `Mission`, `UserMission`, `Avatar`, `AvatarCatalog`, `Notification`.
- Scoring (see `api.txt`): SPIN = 1 point, OVER = 2, BURST = 2, EXTREME = 3; the first player to reach 4 points wins the match.

## Project Structure

```
.
├── backend/                     NestJS application
│   ├── prisma/                  schema.prisma, seed.ts, seed-data.json
│   ├── src/                     Feature modules (auth, tournaments, rounds, gateway, ...)
│   ├── test/                    End-to-end tests
│   ├── tests/integration/       Integration tests
│   ├── generated/prisma/        Generated Prisma client types (committed)
│   └── Dockerfile               Multi-stage image (frontend + backend)
├── frontend/                    React + Vite PWA
│   ├── public/                  Manifest, icons, Firebase messaging service worker
│   └── src/                     pages, components, services, context, hooks, lib, types
├── scripts/run-tests.sh         Build and run the backend test suites
├── docker-compose.yml           Local infrastructure: PostgreSQL, pgAdmin, MinIO
├── docker-compose.test.yml      Isolated PostgreSQL and MinIO for tests
├── init-minio.sh                MinIO bucket initialisation script
├── api.txt, struttura_app.txt   API summary and functional specification (in Italian)
└── .github/workflows/           Docker image build and push workflow
```

## Prerequisites

- Node.js 20 (matches the Docker images) and npm
- Docker and Docker Compose
- Optional: a Firebase project, only needed for push notifications

## Environment Variables

The repository does not include a `.env.example`. Create `backend/.env` (loaded by Prisma, the seed script and the NestJS config) with the variables below.

**Backend (`backend/.env`)**

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | yes | PostgreSQL connection string, for example `postgresql://postgres:postgres@localhost:5432/beyblade` for the bundled compose database |
| `JWT_SECRET` | yes | Secret used to sign tokens |
| `JWT_EXPIRES_IN` | no | Token lifetime |
| `MINIO_ENDPOINT` | no | MinIO host |
| `MINIO_PORT` | no | MinIO API port |
| `MINIO_USE_SSL` | no | `true` or `false` |
| `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` | yes | MinIO credentials (the bundled compose file uses `admin` / `password123`) |
| `MINIO_PUBLIC_URL` | no | Public base URL used for stored image links |
| `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` | no | Firebase Admin credentials for push notifications |
| `CORS_ORIGIN` | no | Comma-separated allowed origins; all origins are reflected if unset |
| `PORT` | no | HTTP port (defaults to `3000`) |

**Frontend (Vite, `frontend/.env*`)**

| Variable | Description |
|----------|-------------|
| `VITE_API_URL` | Backend API base URL |
| `VITE_STORAGE_URL` | Public base URL of the MinIO storage |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_VAPID_KEY` | Firebase web configuration for push notifications |

> A `frontend/.env.production` file is tracked in the repository. Keep real secrets out of version control and never commit Firebase private keys or MinIO credentials.

## Installation and Setup

```bash
git clone https://github.com/Drinamic/blades-crew.git
cd blades-crew
git checkout development
```

1. Start the local infrastructure (see [Docker / Docker Compose](#docker--docker-compose)):

   ```bash
   docker compose up -d
   ```

2. Configure and start the backend:

   ```bash
   cd backend
   npm install
   # create backend/.env (see Environment Variables)
   npx prisma generate
   npx prisma migrate deploy      # or: npx prisma migrate dev
   npm run db:seed                # catalog, missions and avatars from prisma/seed-data.json
   npm run start:dev              # http://localhost:3000/api
   ```

3. Configure and start the frontend (in another terminal):

   ```bash
   cd frontend
   npm install
   # create frontend/.env.local with at least VITE_API_URL
   npm run dev
   ```

## Docker / Docker Compose

`docker-compose.yml` (project name `blades-crew`) provides the local infrastructure:

| Service | Port(s) | Notes |
|---------|---------|-------|
| `postgres` (PostgreSQL 15) | 5432 | Database `beyblade`, with health check |
| `pgadmin` (pgAdmin 4) | 8080 | Web UI for the database |
| `minio` | 9000 (API), 9001 (console) | Object storage |

The default credentials in this file are for local development only. The backend service is present in the compose file but commented out, so the backend runs from source during development.

`init-minio.sh` creates the `blades`, `rackets` and `tips` buckets with public read access. It is mounted into the MinIO container, but the stock MinIO image does not execute that folder automatically, so verify the buckets exist in the MinIO console (http://localhost:9001) and create them if needed.

To build the production image (one image containing backend and built frontend), run from the repository root because the Dockerfile copies both `backend/` and `frontend/`:

```bash
docker build -f backend/Dockerfile -t blades-crew .
```

## Development Workflow

- **Branches:** day-to-day work happens on `development`, with `feature/*` branches for individual features; `main` is the release branch.
- **Backend scripts:** `start:dev`, `build`, `start:prod`, `lint`, `format`, `db:seed`, `db-start` (runs `prisma migrate reset`, which wipes the database).
- **Frontend scripts:** `dev`, `build` (`tsc && vite build`), `preview`, `lint`.
- **Schema changes:** edit `backend/prisma/schema.prisma`, run `npx prisma migrate dev` and commit the migration.
- **WebSocket events:** documented in `backend/src/gateway/events/ws-events.reference.ts`. Clients join a tournament room with `client:join_tournament`.
- **API overview:** `api.txt` and `struttura_app.txt` (Italian) describe the main endpoints and the functional rules.

## Testing

Backend:

```bash
cd backend
npm test                  # unit tests (Prisma is mocked)
npm run test:cov          # with coverage
npm run test:integration  # integration tests (see tests/integration)
npm run test:e2e          # end-to-end tests
```

An isolated PostgreSQL and MinIO stack for tests is defined in `docker-compose.test.yml` (ports 5433, 9001 and 9002, data on tmpfs). `scripts/run-tests.sh` builds the backend and runs the unit tests; pass `--e2e` to start the test stack, push the Prisma schema and run the e2e tests, or `--coverage` for a coverage report.

Frontend:

```bash
cd frontend
npm test                  # Vitest
npm run test:coverage
```

## Production Deployment

- **Image build:** `.github/workflows/docker-build.yml` builds the `backend/Dockerfile` image for `linux/amd64` and `linux/arm64` and pushes it to Docker Hub or GHCR. It runs on pushed semantic version tags (`vX.Y.Z`) and on manual dispatch, and publishes the `X.Y.Z`, `X.Y` and `latest` tags. Required repository secrets: `DOCKER_USERNAME`, `DOCKER_PASSWORD`, `DOCKER_REPOSITORY`.

  ```bash
  git tag v1.0.0 && git push origin v1.0.0
  ```

- **Running the image:** the container listens on port 3000, applies pending Prisma migrations on startup (`prisma migrate deploy`), then starts the server. It serves the API under `/api` and the PWA at `/`. Provide the backend environment variables listed above, including a `DATABASE_URL` pointing to a managed PostgreSQL instance and the MinIO settings.
- **Frontend configuration:** `VITE_*` variables are embedded at build time, so they must be available when the image is built.
- **HTTPS:** the PWA and service workers require HTTPS in production; terminate TLS in a reverse proxy in front of the container. No proxy configuration is included in this repository.

## Screenshots

_Screenshots are not available yet. Placeholders:_

| Home | Tournament detail | Inventory and combos |
|------|-------------------|----------------------|
| `docs/screenshots/home.png` | `docs/screenshots/tournament.png` | `docs/screenshots/inventory.png` |

## Project Links

- Repository: https://github.com/Drinamic/blades-crew
