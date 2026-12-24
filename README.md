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
- Socket.IO (chat, commentary, scoreboard events) + native `ws` (ball stream with sequence replay)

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
- `frontend/.env.local`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SOCKET_URL` (defaults work for local development).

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

## Frontend ↔ Backend Integration

The Next.js app is wired to the live Express APIs and Supabase PostgreSQL data — no hardcoded scores, standings, or fan counts:

- `frontend/src/lib/api.ts` provides typed service functions (`authApi`, `matchesApi`, `predictionsApi`, `chatApi`, `askApi`) around `apiFetch`, which attaches the current Supabase access token as a Bearer header and exposes `buildBallSocketUrl` for `/ws`.
- `frontend/src/lib/auth.ts` uses the Supabase session as the single JWT source (`subscribeAuth`, `getAccessToken`, `getStoredUser`); the browser cache holds only non-sensitive profile data, never tokens or the service-role key.
- `frontend/src/lib/use-live-match.ts` initializes the scoreboard from `GET /api/matches` and a recent ball window (`GET /api/matches/:id/balls?since=&limit=200`, anchored to the latest persisted commentary sequence to keep startup fast on long-running matches), then subscribes to native `/ws?matchId=demo&since=<seq>`.
- On disconnect/reconnect, the hook reconnects using the **last successfully processed `seq`**. Ordered `/ws` replay plus `healGap` (`/balls?since=`) fills missed deliveries before live messages resume, and `applyBallToScoreboard` updates the scoreboard immediately on each new ball.
- Socket.IO retains `ball`, `scoreboard`, `commentary`, `chat:message`, and `innings_switch` events for the match centre, live commentary stream, and authenticated fan chat (`chat:join` / `chat:leave` with `{ matchId }`).
- `frontend/src/lib/stats.ts` derives hero stats, batting/bowling cards, and run-rate values from the real delivery records; predictions, leaderboard, profile, and landing panels all render database-backed values with loading, empty, and error states.
- Prediction targets use the backend's 0-based `over_number` and display 1-based over labels; the form submits the first unstarted over (one past the last delivery in the current innings) and surfaces server validation such as a closed prediction window (`409`).

## Backend Scripts

From `backend/`:

- `npm run dev` — start the API server in watch mode
- `npm run build` — compile TypeScript to `dist/`
- `npm run start` — run the compiled server
- `npm run typecheck` — type-check without emitting
- `npm run test:supabase-auth` — real Supabase Auth + PostgreSQL signup/login integration tests
- `npm run test:matches` — match & ball API integration tests
- `npm run test:unit` — pure scoreboard / cricket rules unit tests
- `npm run test:simulator` — live simulator integration tests
- `npm run test:ws` — 60-client WebSocket engine integration tests
- `npm run test:chat` — realtime fan chat integration tests
- `npm run test:commentary` — AI commentary pipeline tests (fallback, sanitizer, retries, non-blocking enqueue, persistence, endpoint)
- `npm run test:ask` — "Ask the Match" tests (verified stats, unsupported-question refusal, hallucination blocking)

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
- Each delivery is committed to PostgreSQL **before** realtime broadcasts:
  - native `/ws`: `{ "type": "ball", "seq": N, "ball": { ... } }` (ordered replay + live)
  - Socket.IO `ball`: `{ match_id, ball, scoreboard, current_innings }`
  - Socket.IO `scoreboard`: `{ match_id, scoreboard, current_innings }`
  - Socket.IO `commentary`: `{ ball_id, match_id, seq, text, source, attempts }`
  - Socket.IO `innings_switch`: `{ match_id, previous_innings, current_innings, scoreboard }`

## AI Ball Commentary (Gemini)

For every simulated delivery, one short, engaging, single-line commentary line is generated asynchronously by an independent background worker (`backend/src/services/ball-commentary.ts`) using Google Gemini (`GEMINI_API_KEY`, `GEMINI_MODEL` in `backend/.env`).

- **Decoupled from the critical path:** the simulator's `onBall` callback publishes the ball and scoreboard first, then schedules `commentaryWorker.enqueue(...)` via `setImmediate`. `enqueue` is synchronous and non-blocking; Gemini calls, retries and DB writes never delay scoring, `/ws`, or Socket.IO `ball` broadcasts.
- **Ball data only:** the prompt sends only the supplied delivery JSON (batsman, bowler, runs, extras, wickets, legality, event type, over). The output is sanitized to one line (max 200 chars) and rejects digits and match-level statistic vocabulary, so the model cannot invent scores or stats.
- **Resilient:** bounded queue (100) and concurrency (2), per-call timeout, up to 3 attempts with backoff, graceful handling of missing/placeholder keys and API errors, and a deterministic ball-only fallback line (`source: "fallback"`).
- **Persisted:** each line is stored in `public.ball_commentary` (`supabase/migrations/0008_ball_commentary.sql`, one row per `ball_id`) and broadcast as a Socket.IO `commentary` event `{ ball_id, match_id, seq, text, source, attempts }`. The match centre renders this live stream.
- **`GET /api/matches/:id/commentary?since=<seq>&limit=<n>`** — persisted one-line commentary in ascending ball order (`{ "commentary": [...] }`).

```powershell
cd backend
npm run test:commentary
```

> A real `GEMINI_API_KEY` is required for AI-generated lines. With the placeholder key, generation gracefully falls back to deterministic commentary.

## Ask the Match AI Assistant

`POST /api/matches/:id/ask` — body `{ "question": "Who is the top scorer?" }` → `{ "answer": "..." }` (400 on invalid question/ID, 404 on missing match).

- **PostgreSQL is the source of truth:** `loadVerifiedMatchFacts` computes per-innings aggregates via SQL (`sum(runs + extras)`, legal-ball counts, run rate via `formatRunRate`), top scorer(s) via `group by batsman` with tie handling, match totals, current over, and the last 5 deliveries.
- **Supported topics:** top scorer, total runs, current run rate, total wickets, current over, team scores, and recent deliveries. When the match has no deliveries for a topic, the answer explicitly says the information is unavailable.
- **Gemini only explains verified data:** the prompt supplies the structured verified JSON plus strict no-invention rules. Its output is additionally checked in code — any number or capitalized proper noun not present in the verified facts causes the response to be discarded in favour of the deterministic database-grounded answer. Unrelated questions (win predictions, career stats, general knowledge, prompt-injection attempts) are refused without calling Gemini and without mentioning any statistics.
- Short, conversational, single-line answers; graceful degradation when Gemini is unconfigured or fails. The match centre's "Ask the Match AI" panel uses this endpoint.

```powershell
cd backend
npm run test:ask
```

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

## Realtime Fan Chat

- `POST /api/matches/:id/chat` — Bearer Supabase access token required; body `{ "text": "What a fantastic six!" }` (1–240 chars, trimmed) → `201 { "message": { id, match_id, user_id, username, text, created_at } }`
- `GET /api/matches/:id/chat?limit=100` — public chronological history from PostgreSQL
- Broadcasts `chat:message` over Socket.IO to the `match:<publicId>` room after `COMMIT`; clients call `chat:join` / `chat:leave` with `{ matchId }`.
- Rate limit: max 5 messages per 10 seconds per user → `429` with `Retry-After`.
- Moderation runs **before** persistence or broadcast: deterministic server-side rules always apply (HTML/scripts, links, control characters, spam, abuse), and Gemini AI (`GEMINI_API_KEY`, `GEMINI_MODEL`) can only further restrict — never override server rules. Blocked messages → `422`. If Gemini is unavailable, local rules still fail closed on hard violations.

```powershell
cd backend
npm run test:chat
```

## Predictions

- `POST /api/matches/:id/predictions` — Bearer Supabase access token required; body `{ "innings": 1, "over": 5, "bucket": "6-10" }` (`over` is 0-based, matching `balls.over_number`; buckets `0-5`, `6-10`, `11+`). One prediction per fan per innings/over; closes as soon as any delivery exists for that over (`409`).
- `GET /api/matches/:id/predictions` and `GET /api/matches/:id/leaderboard` — history and ranked leaderboard (10 correct, 3 adjacent, 0 otherwise; consistent tie-breaking).

## Authentication (Supabase Auth)

**Supabase Auth is the only user store.** There is no custom password table, bcrypt hash, or app-signed JWT. The browser uses `@supabase/supabase-js` with the public anon key (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) and holds a real Supabase Auth session (`supabase.auth.signInWithPassword`, `setSession`, `autoRefreshToken`, `signOut`). Protected backend routes verify the Supabase access token via `auth.getUser` and read the user's role from `public.users` (never from client input or token claims).

- `POST /api/auth/signup` — `{ "email", "password", "name" }` → `{ "token", "refresh_token", "user" }` (`role: "fan"`). Provisions a confirmed user in **Supabase Auth (`auth.users`)** via the server-only service role key (`email_confirm: true`, so no confirmation email is needed). The `on_auth_user_created` database trigger automatically creates the matching `public.users` profile (`id`, `name`, `email`, `role = 'fan'`), and the endpoint returns a real Supabase session. Duplicate emails are rejected by Supabase Auth (`409`).
- `POST /api/auth/session` — Bearer Supabase access token → `{ "token", "user" }`; reads/ensures the `public.users` profile and enforces the stored role. Used by the sign-in page after `supabase.auth.signInWithPassword`.
- `POST /api/auth/login` — `{ "email", "password" }` → `{ "token", "refresh_token", "user" }` via Supabase Auth password grant.
- `GET /api/me` — protected (Bearer Supabase access token)
- `GET /api/admin/ping` — protected, admin-only

Set `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env`; set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `frontend/.env.local`. Apply migrations `supabase/migrations/0001_init.sql` through `0008_ball_commentary.sql` in order (`0006` creates the profile trigger and removes stale legacy profiles; `0007` adds `public.users.id → auth.users.id ON DELETE CASCADE` so orphan profiles cannot exist; `0008` creates `public.ball_commentary`). **Never expose `SUPABASE_SERVICE_ROLE_KEY` in the frontend.**

Test signup/login, Supabase session tokens, `/api/auth/session`, and direct anon `signInWithPassword` against the real Supabase project (with clean-up):

```powershell
cd backend
npm run test:supabase-auth
```

## Notes

PostgreSQL (Supabase) is the source of truth for matches, balls, users, predictions, and chat. The automated demo simulator runs on the `demo` match while the backend is running. Never expose `SUPABASE_SERVICE_ROLE_KEY` in the frontend.
