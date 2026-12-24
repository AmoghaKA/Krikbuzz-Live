# Krikbuzz Live — Architecture

## Overview

Krikbuzz Live is a monorepo with two runtime applications:

- **Frontend (`/frontend`)**: Next.js App Router application for the public and admin UI.
- **Backend (`/backend`)**: Express.js API server that also hosts a Socket.IO realtime layer.

The backend is the source of truth for match/scoring operations. The frontend consumes REST APIs for standard requests and Socket.IO for realtime updates.

## High-Level Diagram

```text
[Browser / Next.js UI]
        |  HTTP (REST)
        |  WebSocket (Socket.IO)
        v
[Express API + Socket.IO Server]
        |\
        | \__ Background commentary worker -- Gemini API (async, off critical path)
        |
        \____ Supabase PostgreSQL (data)
```

## Monorepo Layout

```text
Krikbuzz Live/
  frontend/                 # Next.js (App Router, TS, Tailwind, shadcn/ui)
    src/
      app/                  # App Router routes/layouts
      components/           # UI components (incl. shadcn/ui)
      lib/                  # Client utilities (API/socket helpers)
  backend/                  # Express + Socket.IO (TS)
    src/
      config/               # Environment/config loading
      routes/               # REST route handlers
      socket/               # Socket.IO server setup & event handlers
      lib/                  # Service clients (Supabase, Gemini)
      app.ts                # Express app composition
      index.ts              # HTTP + Socket.IO bootstrap
  docs/                     # Design notes, API docs, ADRs
```

## Frontend (Next.js)

- **App Router** for routing, layouts, and server/client component composition.
- **Tailwind CSS** for styling; **shadcn/ui** for accessible, composable UI primitives.
- **Lucide** for icons.
- A small API client layer (`src/lib`) will centralize REST calls to the backend.
- A Socket.IO client wrapper will manage realtime subscriptions (match score updates, commentary, etc.).

## Backend (Express + Socket.IO)

- **Express** serves REST endpoints under `/api/*`.
- **Socket.IO** is attached to the same HTTP server to support realtime features.
  - Transports are configured as `["websocket", "polling"]` for explicit WebSocket compatibility with a fallback.
- **Config module** loads and validates environment variables.
- **Service clients**:
  - Supabase client for PostgreSQL access.
  - Gemini client for AI-powered features (summaries, insights, etc.).

### Initial Endpoint

- `GET /api/health` → `{ "status": "ok" }` (liveness check)

## Data Layer (Supabase PostgreSQL)

Supabase PostgreSQL will store core domain data (teams, players, matches, innings, ball-by-ball events, users/roles, etc.). The backend will access Supabase using server-side keys; the frontend will only use public/anon credentials if/when direct client access is needed.

## AI Layer (Gemini)

Gemini is used server-side only (never from the browser); the API key is loaded from `GEMINI_API_KEY` in backend environment variables.

- **AI ball commentary:** `BallCommentaryWorker` runs asynchronously after the simulator commits and broadcasts each ball. It sends only the supplied delivery fields to Gemini, sanitizes the single-line response (no digits or invented statistics), retries with bounded backoff, persists to `public.ball_commentary`, and emits a `commentary` Socket.IO event. Unavailable/failing Gemini calls fall back to deterministic ball-only commentary. Scoreboard, `/ws`, and `ball` broadcasts never wait on AI.
- **Ask the Match (`POST /api/matches/:id/ask`):** PostgreSQL-derived `VerifiedMatchFacts` are assembled by backend SQL queries and supplied to Gemini. A strict verifier rejects any number or proper noun not in those facts, so unsupported questions and hallucinations never produce fabricated statistics; deterministic database-grounded answers are always the safe fallback.

## Environment & Configuration

- Each app has its own `.env.example` with documented variables and no secrets.
- Frontend uses `NEXT_PUBLIC_*` variables for browser-safe config (API/socket URLs).
- Backend validates required config at startup (strict in production, permissive in local dev so the scaffold boots before services are provisioned).

## Development Flow

1. Run the backend on port `4000` (`npm run dev` in `backend/`).
2. Run the frontend on port `3000` (`npm run dev` in `frontend/`).
3. Frontend calls `http://localhost:4000/api/*` and connects to Socket.IO at the same origin.

## Future Evolution (planned)

- Match, team, player, and ball-by-ball scoring APIs.
- Auth and role-based access (admin/scorer/viewer) via Supabase Auth.
- Realtime rooms per match for live score broadcasts.
- AI-generated commentary and match insights.
- Observability (structured logging, metrics) and deployment configs.
