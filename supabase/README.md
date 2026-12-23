# Supabase Database Setup (Krikbuzz Live)

This folder contains the PostgreSQL schema for Krikbuzz Live, designed for Supabase.

## Files

- `migrations/0001_init.sql` — complete initial schema (tables, constraints, indexes, RLS, role-protection trigger).
- `migrations/0002_fan_role.sql` — run only if you applied an earlier `0001_init.sql` that used role `'user'` instead of `'fan'`; migrates `'user'` → `'fan'`. Run in autocommit mode (Supabase SQL Editor default); do not wrap in `BEGIN/COMMIT` or `psql -1` (PostgreSQL 55P04).
- `migrations/0003_demo_match.sql` — adds `public_id` to `matches` and seeds the `demo` match with 42 ball-by-ball events (unique increasing `seq`).
- `migrations/0004_simulator_innings.sql` — widens innings check constraints from `(1, 2)` to `(1, 32767)` so the continuous demo simulator can switch innings repeatedly while `seq` stays strictly increasing. Run in autocommit mode.

## What the schema includes

Tables:
- `users` — app users (`id, name, email, password_hash, role, created_at`)
- `matches` — match metadata (`team1, team2, status, current_innings`)
- `balls` — ball-by-ball events (per-match `seq`, innings/over/ball, runs/extras/wickets)
- `predictions` — user over predictions (`bucket`, `points`)
- `chat_messages` — match fan chat
- `innings_summaries` — innings summary + JSON highlights

Key guarantees:
- UUID primary keys (`gen_random_uuid()`).
- Foreign keys to `matches` and `users` (cascade on delete).
- Unique sequence number per match: `unique (match_id, seq)` on `balls`.
- One prediction per user per innings and over: `unique (match_id, user_id, innings, over)`.
- Indexes for `match_id`, `seq`, and prediction lookups (including `match_id, innings, over`).
- Timestamps stored as `timestamptz` (UTC, default `now()`).
- Check constraints for valid innings/overs/runs/roles/status values.

## How to execute

### Option A: Supabase Dashboard (SQL Editor) — quickest

1. Create/open your Supabase project.
2. In the Supabase Dashboard, go to **SQL Editor**.
3. Open `supabase/migrations/0001_init.sql` from this repo.
4. Paste the full contents into a new query and click **Run**.
5. Verify tables in **Table Editor** (or run the verification queries below).

### Option B: Supabase CLI (recommended for migrations)

1. Install the Supabase CLI: https://supabase.com/docs/guides/cli
2. Authenticate and link your project:
   ```bash
   supabase login
   supabase link --project-ref <your-project-ref>
   ```
3. Copy the migration into your Supabase migrations flow (this repo already uses `supabase/migrations/`).
   If you initialized Supabase in this folder, run:
   ```bash
   supabase db push
   ```
   Or apply the SQL directly:
   ```bash
   supabase db execute --file supabase/migrations/0001_init.sql
   ```

### Option C: psql (direct Postgres connection)

Use the connection string from Supabase (**Project Settings > Database**). Prefer a secure environment variable for the connection string.

```bash
psql "<your-supabase-postgres-connection-string>" -f supabase/migrations/0001_init.sql
```

## Verification queries

```sql
-- Tables
select table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('users','matches','balls','predictions','chat_messages','innings_summaries')
order by table_name;

-- Unique constraints / indexes
select indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in ('balls', 'predictions')
order by tablename, indexname;

-- RLS enabled
select relname, relrowsecurity
from pg_class
where relname in ('users','matches','balls','predictions','chat_messages','innings_summaries');
```

## Security notes (important)

- **Never expose the Supabase `service_role` key in frontend code.** The frontend must use only the anon/publishable key (`NEXT_PUBLIC_*`).
- The `service_role` key bypasses RLS and must be used only by the backend server (`backend/.env`, server-side only).
- **Users must not be able to modify their roles from the client.** This schema enforces that with:
  - a `prevent_role_escalation` trigger on `public.users`,
  - RLS policies that only allow self-updates with `role = 'fan'`,
  - column-level privilege revocation: `UPDATE (role)` is revoked from `anon`/`authenticated`.
- Write operations for matches/balls/innings summaries should be performed by the backend using the service role (or a tightly controlled server-side function).
- The `users` table is included as requested. If you adopt Supabase Auth (`auth.users`) fully, align this table with `auth.users` (e.g. make `id` reference `auth.users(id)` and drop `password_hash`) in a follow-up migration. For this initial schema, the requested fields are preserved.