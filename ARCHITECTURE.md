# Architecture

## System overview

Krikbuzz Live is a monorepo with a Next.js frontend and an Express backend. PostgreSQL (Supabase) is the source of truth for matches, balls, predictions, chat, and commentary. Supabase Auth is the source of truth for user identity.

```text
+---------------------------+         HTTPS / WSS          +-----------------------------+
|   Frontend (Next.js)      |  <------------------------>  |  Backend (Express + WS)     |
|   Vercel                  |   REST: /api/*               |  Render                     |
|                           |   WS:   /ws?matchId&since    |                             |
| - Match UI                |   SIO:  Socket.IO (chat/     | - REST APIs                 |
| - Auth (Supabase session) |         commentary/score)    | - Native /ws ball stream    |
| - Poll/rehydrate + WS     |                              | - Socket.IO room events     |
+-------------+-------------+                              | - Demo simulator            |
              |                                            | - AI commentary worker      |
              | Supabase Auth (anon key)                   | - Ask-the-Match service     |
              v                                            +-------------+---------------+
+---------------------------+                                            |
| Supabase Auth             |                                            | SQL (pg pool)
| - email/password          |                                            v
| - access/refresh tokens   |                              +-----------------------------+
+-------------+-------------+                              | Supabase PostgreSQL         |
              | JWT verified by backend                    | - matches / balls           |
              v                                            | - users (profile + role)    |
+---------------------------+                              | - predictions               |
| Backend auth middleware   |                              | - chat_messages             |
| - verify token via        |                              | - ball_commentary           |
|   Supabase Auth          |                              +-----------------------------+
| - load role from DB       |
+---------------------------+
```

## Runtime components

### Frontend (`frontend/`)
- **Next.js App Router** pages: `/` (landing), `/match` (live match), `/sign-in`, `/sign-up`.
- **`src/lib/api.ts`**: typed API client (`apiFetch`) and named endpoint functions.
- **`src/lib/auth.ts`**: stores Supabase session access token and non-sensitive user profile in local storage; subscribes to auth state.
- **`src/lib/use-live-match.ts`**: central live-match hook.
  - Loads match + recent balls via REST.
  - Opens native WebSocket `/ws` with `since=<lastProcessedSeq>`.
  - Reconnects with exponential backoff and replays from last processed seq.
  - Applies balls immediately to local scoreboard for responsive UI.
  - Hydrates AI commentary via REST and listens for Socket.IO `commentary` events.

### Backend (`backend/`)
- **`src/index.ts`**: bootstraps env validation, DB connectivity check, HTTP server, Socket.IO, native WS engine, commentary worker, and demo simulator.
- **`src/app.ts`**: Express app, CORS, JSON parsing, route mounting, error handlers.
- **Routes**: auth, matches/balls/commentary, predictions/leaderboard, chat, ask, me, admin.
- **`src/realtime/index.ts`**: native WebSocket engine for ball fan-out.
  - Validates `matchId` and `since`.
  - Replays missed balls from DB (or in-memory cache) in ascending seq order.
  - Queues per-client sends to preserve order and apply backpressure.
- **`src/socket/index.ts`**: Socket.IO server for room-based events (`chat:join/leave`, commentary/chat/scoreboard broadcasts).
- **`src/services/simulator.ts`**: demo ball generator.
  - Runs on an interval.
  - Uses PostgreSQL transaction-scoped advisory lock to prevent multi-instance race.
  - Derives next delivery state from DB (`MAX(seq)`, last ball, aggregates) every tick.
  - Inserts ball, updates match innings state, commits, then broadcasts.
- **`src/services/ball-commentary.ts`**: async bounded queue worker for AI commentary (never blocks ball ingestion/broadcast).

## Database model (core tables)

Migrations live in `supabase/migrations/`.

- **`public.users`**
  - `id uuid` (matches Supabase Auth user id), `name`, `email`, `role` (`fan|scorer|admin`), timestamps.
  - `password_hash` is nullable/legacy; Supabase Auth is the password store.
  - Trigger `on_auth_user_created` creates profile rows for new auth users.
- **`public.matches`**
  - `id uuid PK`, `public_id text unique` (e.g. `demo`), teams, status, `current_innings`, overs/wickets limits, timestamps.
- **`public.balls`**
  - `id uuid PK`, `match_id FK -> matches`, `seq int` (monotonic per match), innings/over/ball, batsman/bowler, runs/extras/wickets, `is_legal`, `event_type`, timestamps.
  - Unique/indexed for per-match ordered replay (`match_id, seq`).
- **`public.ball_commentary`**
  - Commentary per ball (`ball_id` unique), stores text/source/attempts/error metadata.
- **`public.predictions`**
  - Fan prediction for an innings/over bucket with scoring status/points.
- **`public.chat_messages`**
  - Persisted moderated chat messages per match/user.

## Key data flows

### Live ball delivery
1. Simulator tick acquires advisory lock and reads current DB state.
2. Computes next legal/illegal delivery state (`over_number` is 0-based in DB).
3. Inserts `balls` row and updates `matches.current_innings` in one transaction.
4. After commit: publishes to native WS engine and emits Socket.IO `ball`/`scoreboard` (and innings switch if needed).
5. Enqueues commentary generation asynchronously (`setImmediate` + worker queue).

### Reconnect / missed-ball recovery
1. Client tracks last processed `seq`.
2. On connect/reconnect, client opens `/ws?matchId=demo&since=<lastSeq>`.
3. Server replays `seq > since` in ascending order (DB/cache), then switches to live.
4. Client dedupes by seq and applies in order.

### Ask the Match (grounded)
1. Backend loads verified facts from PostgreSQL (aggregates, top scorer, recent deliveries).
2. A deterministic answer is produced for supported intents.
3. Optional Gemini phrasing is accepted only if every number/capitalized proper noun in the candidate appears in verified facts; otherwise deterministic answer is returned.

## Engineering trade-offs

- **Supabase Auth as sole identity store**: avoids password duplication and custom JWT drift; adds dependency on Supabase Auth availability.
- **Native WS for balls + Socket.IO for rooms**: WS gives a simple ordered ball stream with explicit `since` replay; Socket.IO simplifies chat rooms/broadcast ergonomics.
- **Simulator derives state from DB every tick**: slightly more read work, but restart-safe and avoids in-memory sequence corruption.
- **Advisory lock for simulator**: prevents duplicate ball generation across multiple instances; safe with transaction poolers.
- **In-memory chat rate limiter**: simple and fast for single backend instance; not globally consistent across multiple instances (would move to Redis/DB for horizontal scale).
- **In-memory WS cache**: reduces replay DB reads for recent deliveries; DB remains source of truth.
- **AI guardrails over raw LLM output**: commentary sanitizer and Ask-the-Match fact verifier may reject/fallback some AI outputs, but prevent invented stats/names.
- **No manual simulate endpoint**: simpler demo operation and fewer abuse surfaces; less operator control in production.

## Production notes

- Set `CORS_ORIGIN` to the exact frontend origin(s).
- Use Supabase connection pooler for `DATABASE_URL` in hosted environments.
- Keep `SUPABASE_SERVICE_ROLE_KEY` server-only.
- Health check: `GET /api/health`.
- Render free tier may sleep; for an always-live demo use an always-on service or external ping.
