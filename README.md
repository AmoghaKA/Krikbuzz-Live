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
