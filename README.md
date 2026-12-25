# Krikbuzz Live

Krikbuzz Live is a full-stack cricket platform with a Next.js frontend, an Express + WebSocket backend, and Supabase PostgreSQL for persistence/auth. It delivers live ball-by-ball updates, AI commentary, fan chat, predictions/leaderboard, and "Ask the Match" grounded in database facts.

## What is included

- **Frontend (Next.js App Router)**: landing + live match UI, auth screens, predictions, leaderboard, fan chat, Ask the Match.
- **Backend (Express + TypeScript)**: REST APIs, native WebSocket `/ws` for ball delivery, Socket.IO for chat/commentary events, demo simulator.
- **Database/Auth (Supabase)**: PostgreSQL tables + migrations, Supabase Auth as the only user identity store.
- **AI (Gemini, optional)**: ball commentary generation and Ask-the-Match answer phrasing with strict safety/grounding guards.

## Repository layout

```text
.
├── frontend/                 # Next.js app (Vercel target)
├── backend/                  # Express API + WS + simulator (Render target)
├── supabase/migrations/      # SQL migrations (apply in order)
├── README.md
├── ARCHITECTURE.md
└── AI_USAGE.md
```

## Prerequisites

- Node.js 20+ (tested with Node 22)
- npm
- A Supabase project (PostgreSQL + Auth)

## Environment variables

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and fill values:

| Variable | Required | Description |
|---|---|---|
| `PORT` | no | API port (default `4000`; Render provides `PORT`) |
| `NODE_ENV` | no | `development` / `production` |
| `CORS_ORIGIN` | yes (prod) | Allowed frontend origin(s), comma-separated (e.g. `https://your-app.vercel.app`) |
| `SIMULATOR_INTERVAL_MS` | no | Demo ball cadence in ms (default `3000`) |
| `DATABASE_URL` | yes | Supabase Postgres connection string (use pooler for hosted deploy) |
| `SUPABASE_URL` | yes | Supabase project URL |
| `SUPABASE_ANON_KEY` | yes | Supabase anon key (server-side auth client) |
| `SUPABASE_SERVICE_ROLE_KEY` | yes (server-only) | Supabase service role key. **Never expose to frontend/browser.** |
| `GEMINI_API_KEY` | no | Gemini API key (optional; safe fallbacks used when missing) |
| `GEMINI_MODEL` | no | Gemini model (default `gemini-2.0-flash`) |

### Frontend (`frontend/.env.local`)

Copy `frontend/.env.example` to `frontend/.env.local`:

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase anon key (public) |
| `NEXT_PUBLIC_API_URL` | yes | Backend base URL (e.g. `https://your-backend.onrender.com`) |
| `NEXT_PUBLIC_SOCKET_URL` | yes | Socket.IO base URL (usually same as backend) |

> Never put `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, or `GEMINI_API_KEY` in frontend env vars.

## Local setup

### 1. Install dependencies

```bash
cd backend
npm install

cd ../frontend
npm install
```

### 2. Configure environment

- Create `backend/.env` from `backend/.env.example`.
- Create `frontend/.env.local` from `frontend/.env.example`.

### 3. Apply database migrations

Apply SQL files in order against your Supabase/Postgres database:

```text
supabase/migrations/0001_init.sql
supabase/migrations/0002_fan_role.sql
supabase/migrations/0003_demo_match.sql
supabase/migrations/0004_simulator_innings.sql
supabase/migrations/0005_predictions.sql
supabase/migrations/0006_supabase_auth_only.sql
supabase/migrations/0007_auth_users_fk.sql
supabase/migrations/0008_ball_commentary.sql
```

You can run them in the Supabase SQL editor or with `psql` using `DATABASE_URL`.

### 4. Start backend

```bash
cd backend
npm run dev
```

Backend default: `http://localhost:4000`  
Health check: `GET http://localhost:4000/api/health` → `{"status":"ok"}`

The demo simulator starts automatically on boot, generates a ball every `SIMULATOR_INTERVAL_MS` (default 3000ms), persists it to PostgreSQL, and broadcasts it.

### 5. Start frontend

```bash
cd frontend
npm run dev
```

Frontend default: `http://localhost:3000`

## Production deployment (prepared)

> This repo is prepared for the target deployment topology below. Do not treat this as a claim that a live deployment has already been completed/verified.

### Database: Supabase PostgreSQL
- Create a Supabase project.
- Apply all migrations in `supabase/migrations/` in order.
- Use the Supabase **connection pooler** URI for `DATABASE_URL` on hosted backends.
- Keep `SUPABASE_SERVICE_ROLE_KEY` server-only.

### Backend: Render (Web Service)
- **Root directory**: `backend`
- **Build command**: `npm install && npm run build`
- **Start command**: `npm start`
- **Health check path**: `/api/health`
- **Environment variables**: set all backend variables from `.env.example` (`PORT` is supplied by Render automatically; the app listens on `0.0.0.0:$PORT`).
- **CORS**: set `CORS_ORIGIN` to the deployed Vercel frontend URL (comma-separate multiple origins if needed).
- **WebSocket**: native WS is served on the same HTTP server at `/ws` (works on Render). Socket.IO is on the same server.
- **Simulator**: starts automatically during bootstrap; no manual trigger endpoint.
- **Restart safety**: simulator uses a PostgreSQL advisory lock and derives the next sequence from `MAX(seq)` in DB on every tick, so restarts do not create sequence conflicts/duplicates.

### Frontend: Vercel
- **Root directory**: `frontend`
- **Framework preset**: Next.js
- **Build command**: `npm run build` (default)
- **Environment variables**: set all `NEXT_PUBLIC_*` vars from `frontend/.env.example`.
- Set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SOCKET_URL` to the deployed Render backend URL (HTTPS/WSS handled by the browser/client libraries).

### Post-deploy verification checklist
- `GET https://<backend>/api/health` returns `{"status":"ok"}`.
- Frontend loads and shows live match data from backend APIs.
- `wss://<backend>/ws?matchId=demo&since=<lastSeq>` connects and receives `{"type":"ball",...}` messages.
- Signup/login works (Supabase Auth).
- Chat post works for authenticated fan; rate limit returns `429` on 6th message within 10s.
- Ask-the-match returns grounded answer.
- Restart backend and confirm ball `seq` continues without gaps/duplicates.

## API documentation

Base URL: `http://localhost:4000` (local) / deployed Render URL (production)

### Health
- `GET /api/health`
  - **200**: `{"status":"ok"}`

### Auth (Supabase Auth-backed)
- `POST /api/auth/signup`
  - Body: `{"name":"...","email":"...","password":"..."}`
  - **201**: `{"token":"<supabase_access_token>","refresh_token":"...","user":{"id","name","email","role":"fan"}}`
  - Notes: role is always `fan` (no self-assigned admin). `409` on duplicate email.
- `POST /api/auth/login`
  - Body: `{"email":"...","password":"..."}`
  - **200**: same shape as signup
- `POST /api/auth/session` (auth required)
  - **200**: `{"token":"<same bearer token>","user":{...}}`
- `GET /api/me` (auth required)
  - **200**: `{"user":{"id","name","email","role"}}`

### Matches / live data
- `GET /api/matches`
  - **200**: `{"matches":[{"id":"demo","db_id":"<uuid>","team1","team2","status","current_innings","created_at","scoreboard":{...},"balls_url":"/api/matches/demo/balls"}]}`
- `GET /api/matches/:id/balls?since=<seq>&limit=<n>&offset=<n>`
  - `since` defaults `0`; returns balls with `seq > since`, ascending.
  - `limit` defaults/max `200`.
  - **200**: `{"balls":[...], "pagination"?:{...}}`
- `GET /api/matches/:id/commentary?since=<seq>&limit=<n>`
  - **200**: `{"commentary":[{"ball_id","seq","text","source","attempts","created_at"}]}`

### Predictions (auth required, fan role)
- `POST /api/matches/:id/predictions`
  - Body: `{"innings":<number>,"over":<0-based over number>,"bucket":"0-5"|"6-10"|"11+"}`
  - **201**: `{"prediction":{...}}`
  - **409**: prediction window closed (over already started) or duplicate
- `GET /api/matches/:id/predictions` (auth required)
  - **200**: `{"predictions":[...],"summary":{...}}`
- `GET /api/matches/:id/leaderboard`
  - **200**: `{"match_id":"demo","leaderboard":[{"rank","user_id","name","total_points","correct_predictions","total_predictions"}]}`

### Fan chat
- `GET /api/matches/:id/chat?limit=<n>`
  - **200**: `{"messages":[{"id","match_id","user_id","username","text","created_at"}]}`
- `POST /api/matches/:id/chat` (auth required)
  - Body: `{"text":"..."}`
  - **201**: `{"message":{...}}`
  - **422**: moderation rejected (abuse/spam/link/markup)
  - **429**: rate limited (`5 messages / 10 seconds / user`, includes `Retry-After`)

### Ask the Match
- `POST /api/matches/:id/ask`
  - Body: `{"question":"..."}`
  - **200**: `{"answer":"..."}`
  - Answers are grounded in PostgreSQL-computed match facts; unsupported questions are refused.

### Admin (example protected route)
- `GET /api/admin/health` (auth + admin role)
  - **200**: admin-only health payload
  - **401/403** for missing/invalid token or non-admin role

## WebSocket / realtime contracts

### Native WebSocket (ball feed)
- Endpoint: `ws(s)://<backend>/ws?matchId=demo&since=<lastSeq>`
- Server messages:
  - `{"type":"ball","seq":<n>,"ball":{...}}`
  - `{"type":"error","message":"..."}`
- Behavior:
  - Validates `matchId` and `since`.
  - Replays missed balls in ascending `seq` order, then continues with live balls.
  - Client should reconnect using the last successfully processed `seq`.

### Socket.IO (chat/commentary/scoreboard events)
- Same origin/port as backend.
- Client emits: `chat:join` / `chat:leave` with `{ "matchId": "demo" }` (acknowledged).
- Server emits:
  - `ball` → `{ match_id, ball, scoreboard, current_innings }`
  - `scoreboard` → `{ match_id, scoreboard, current_innings }`
  - `commentary` → `{ match_id, commentary }`
  - `chat:message` → `{ match_id, message }`
  - `innings_switch` → `{ match_id, previous_innings, current_innings }`

## Test logins / roles

There are **no hardcoded demo credentials** in the codebase and no seeded passwords (auth is handled by Supabase Auth).

- **Fan (default)**: create an account via `POST /api/auth/signup` or the frontend Sign Up page.
- **Admin**: create a normal user first, then promote in the database (service-side only):

```sql
update public.users
set role = 'admin'
where email = 'your-admin@example.com';
```

This preserves the security rule that users cannot self-assign admin/scorer roles.

## Running tests

Backend:

```bash
cd backend
npm run typecheck
npm run build
npm run test:unit
npm run test:matches
npm run test:simulator
npm run test:ws
npm run test:chat
npm run test:commentary
npm run test:ask
npm run test:supabase-auth
```

Notes:
- Integration tests require a configured `backend/.env` pointing to a real Supabase/Postgres project and seeded demo match.
- `test:ws` and live tests are timing-sensitive because the simulator is continuously inserting balls.

## Known limitations

- No manual `/simulate` endpoint (simulator is automatic).
- Chat rate limit is in-memory per backend process (single-instance assumption).
- Gemini features degrade safely when `GEMINI_API_KEY` is missing/invalid (deterministic/local fallback behavior).
- Render free instances may sleep when idle; use a paid/always-on instance or external health ping for uninterrupted demo operation.
