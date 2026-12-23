# Krikbuzz Live

Krikbuzz Live is a production-oriented cricket live scoring platform built as a monorepo with a Next.js frontend and an Express + Socket.IO backend.

## Tech Stack

**Frontend**
- Next.js (App Router)
- TypeScript
- Tailwind CSS
- shadcn/ui
- Lucide icons

**Backend**
- Node.js + Express.js
- TypeScript
- Socket.IO (WebSocket transport with polling fallback)

**Database**
- Supabase PostgreSQL

**AI**
- Google Gemini API

## Project Structure

```text
Krikbuzz Live/
  frontend/            # Next.js web app
  backend/             # Express API + Socket.IO server
  docs/                # Project documentation
  README.md
  ARCHITECTURE.md
  .gitignore
```

## Prerequisites

- Node.js 18+ (Node.js 20 LTS recommended)
- npm 9+

## Environment Setup

Create local environment files from the examples:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env.local
```

Then fill in the values:

- `backend/.env`: Supabase and Gemini credentials (and optional server/CORS overrides).
- `frontend/.env.local`: API and Socket.IO URLs (defaults work for local development).

> Never commit real secrets. Only `.env.example` files are tracked.

## Install Dependencies

```powershell
cd frontend
npm install

cd ..\backend
npm install
```

## Run in Development

Start the backend (Terminal 1):

```powershell
cd backend
npm run dev
```

Start the frontend (Terminal 2):

```powershell
cd frontend
npm run dev
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:4000
- Health check: http://localhost:4000/api/health

## Backend Scripts

From `backend/`:

- `npm run dev` — start the API server in watch mode
- `npm run build` — compile TypeScript to `dist/`
- `npm run start` — run the compiled server
- `npm run typecheck` — type-check without emitting
- `npm run test:auth` — auth smoke tests
- `npm run test:matches` — match & ball API integration tests
- `npm run test:unit` — pure scoreboard / cricket rules unit tests
- `npm run test:simulator` — live simulator integration tests
- `npm run test:ws` — 60-client WebSocket engine integration tests

## Frontend Scripts

From `frontend/`:

- `npm run dev` — start the Next.js dev server
- `npm run build` — create a production build
- `npm run start` — run the production build
- `npm run lint` — run ESLint

## Health Endpoint

`GET /api/health`

Response:

```json
{ "status": "ok" }
```

## Match & Ball Endpoints

- `GET /api/matches` — returns match list with derived scoreboard (`?limit=&offset=`)
- `GET /api/matches/:id/balls?since=<seq>` — returns `{ "balls": [...] }` with `seq > since`, ascending (`?limit=&offset=` optional)
  - Demo match ID: `demo` (seeded by `supabase/migrations/0003_demo_match.sql`); UUID lookup also supported.

Run integration tests (requires `DATABASE_URL` and migrations applied):

```powershell
cd backend
npm run test:matches
```

## Live Demo Ball Simulator

The backend automatically starts a singleton simulator for the `demo` match on boot (`SIMULATOR_INTERVAL_MS`, default `3000`ms). It runs indefinitely and emits one delivery per tick:

- Realistic events: dot, 1/2/3 runs, four, six, wicket, wide, no-ball, bye, leg-bye.
- Wides and no-balls are illegal deliveries (do not count toward overs), but their extras count in the team total. Byes/leg-byes are legal deliveries and count as extras. Overs and run rate use legal deliveries only.
- Every delivery gets a strictly increasing, gap-free `seq` allocated inside a `SELECT ... FOR UPDATE` transaction on the match row plus a transaction-scoped PostgreSQL advisory lock (`pg_try_advisory_xact_lock`), so multiple backend processes cannot double-emit.
- Latest `seq`, innings, over and ball state are recovered from PostgreSQL on every tick, so restarts continue seamlessly.
- Innings switch on all out (10 wickets), 20 overs, or chase target reached; innings 1→2→3→4… alternates batting teams while `seq` keeps increasing forever (requires `supabase/migrations/0004_simulator_innings.sql`).
- Each delivery is committed to PostgreSQL **before** Socket.IO broadcasts:
  - `ball`: `{ match_id, ball, scoreboard, current_innings }`
  - `scoreboard`: `{ match_id, scoreboard, current_innings }`
  - `innings_switch`: `{ match_id, previous_innings, current_innings, scoreboard }`

## Realtime WebSocket Engine

Native WebSocket endpoint (coexists with Socket.IO on the same HTTP server):

```text
/ws?matchId=<id>&since=<seq>
```

- `matchId` accepts the demo ID `demo` or the match UUID; `since` is a non-negative integer (default `0`).
- Every delivery is sent as JSON:
  ```json
  { "type": "ball", "seq": 1, "ball": { "...": "..." } }
  ```
- On connect/reconnect, all committed deliveries with `seq > since` are replayed from PostgreSQL in ascending order before that client receives live messages.
- A per-match single-writer queue serializes replay and live broadcasts. The simulator publishes only after `COMMIT` and `seq` is strictly increasing, so queue order equals commit order; a per-client `nextSeq` cursor plus a shared per-match cache eliminate gaps and duplicates across replay/live transitions (at most one DB query per delivery for all fans combined).
- Invalid `matchId`/`since` → HTTP 400; unknown match → HTTP 404. Socket errors and disconnects clean up client state.

Run the 60-client WebSocket stress/replay test:

```powershell
cd backend
npm run test:ws
```

## Authentication Endpoints

- `POST /api/auth/signup` — `{ "email", "password", "name" }` → `{ "token", "user" }` (`role: "fan"`)
- `POST /api/auth/login` — `{ "email", "password" }` → `{ "token", "user" }`
- `GET /api/me` — protected (Bearer JWT)
- `GET /api/admin/ping` — protected, admin-only

Set `DATABASE_URL` and `JWT_SECRET` in `backend/.env` and run `supabase/migrations/0001_init.sql` (and `0002_fan_role.sql` if you applied an earlier version of `0001_init.sql`).

Test the auth flow locally without a database:

```powershell
cd backend
npm run test:auth
```

## Notes

This is the initial project scaffold. Feature implementation (live scoring, match management, AI insights, etc.) will be layered on top of this foundation.
