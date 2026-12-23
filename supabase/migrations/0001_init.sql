-- Krikbuzz Live - initial database schema (Supabase / PostgreSQL)
-- Run in Supabase SQL Editor or via the Supabase CLI.
-- All timestamps are stored as timestamptz (UTC).

begin;

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum ('fan', 'scorer', 'admin');
  end if;

  if not exists (select 1 from pg_type where typname = 'match_status') then
    create type public.match_status as enum ('upcoming', 'live', 'completed', 'abandoned');
  end if;

  if not exists (select 1 from pg_type where typname = 'ball_event_type') then
    create type public.ball_event_type as enum (
      'dot', 'run', 'boundary', 'six', 'wicket', 'wide', 'no_ball', 'bye', 'leg_bye', 'other'
    );
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 1) users
-- ---------------------------------------------------------------------------
create table if not exists public.users (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  email         text not null,
  password_hash text not null,
  role          public.user_role not null default 'fan',
  created_at    timestamptz not null default now(),
  constraint users_name_length check (char_length(trim(name)) between 1 and 100),
  constraint users_email_unique unique (email),
  constraint users_email_format check (position('@' in email) > 1),
  constraint users_password_hash_not_empty check (char_length(password_hash) > 0)
);

comment on table public.users is 'Application users. Role must never be modified from client-side code.';
comment on column public.users.role is 'Access role. Protected from client modification by trigger + RLS.';

-- ---------------------------------------------------------------------------
-- 2) matches
-- ---------------------------------------------------------------------------
create table if not exists public.matches (
  id              uuid primary key default gen_random_uuid(),
  team1           text not null,
  team2           text not null,
  status          public.match_status not null default 'upcoming',
  current_innings smallint not null default 1,
  created_at      timestamptz not null default now(),
  constraint matches_team1_not_empty check (char_length(trim(team1)) > 0),
  constraint matches_team2_not_empty check (char_length(trim(team2)) > 0),
  constraint matches_teams_distinct check (trim(team1) <> trim(team2)),
  constraint matches_current_innings_valid check (current_innings in (1, 2))
);

comment on table public.matches is 'Cricket matches.';

-- ---------------------------------------------------------------------------
-- 3) balls
-- ---------------------------------------------------------------------------
create table if not exists public.balls (
  id           uuid primary key default gen_random_uuid(),
  match_id     uuid not null references public.matches(id) on delete cascade,
  seq          integer not null,
  innings      smallint not null,
  over_number  smallint not null,
  ball_number  smallint not null,
  batsman      text not null,
  bowler       text not null,
  runs         smallint not null default 0,
  extras       smallint not null default 0,
  wickets      smallint not null default 0,
  is_legal     boolean not null default true,
  event_type   public.ball_event_type not null default 'run',
  created_at   timestamptz not null default now(),

  -- One unique sequence number per match (delivery/event order).
  constraint balls_match_seq_unique unique (match_id, seq),

  constraint balls_seq_positive check (seq > 0),
  constraint balls_innings_valid check (innings in (1, 2)),
  constraint balls_over_non_negative check (over_number >= 0),
  constraint balls_ball_number_valid check (ball_number between 1 and 20),
  constraint balls_batsman_not_empty check (char_length(trim(batsman)) > 0),
  constraint balls_bowler_not_empty check (char_length(trim(bowler)) > 0),
  constraint balls_runs_valid check (runs between 0 and 7),
  constraint balls_extras_valid check (extras between 0 and 7),
  constraint balls_wickets_valid check (wickets between 0 and 2)
);

comment on table public.balls is 'Ball-by-ball scoring events. seq is the canonical per-match event order.';
comment on column public.balls.seq is 'Monotonic sequence number within a match. Unique per match.';
comment on column public.balls.is_legal is 'Whether the delivery counts toward the over (false for wides/no-balls).';

-- ---------------------------------------------------------------------------
-- 4) predictions
-- ---------------------------------------------------------------------------
create table if not exists public.predictions (
  id         uuid primary key default gen_random_uuid(),
  match_id   uuid not null references public.matches(id) on delete cascade,
  user_id    uuid not null references public.users(id) on delete cascade,
  innings    smallint not null,
  over       smallint not null,
  bucket     text not null,
  points     integer not null default 0,
  created_at timestamptz not null default now(),

  -- One prediction per user per innings and over (per match).
  constraint predictions_user_match_innings_over_unique unique (match_id, user_id, innings, over),

  constraint predictions_innings_valid check (innings in (1, 2)),
  constraint predictions_over_non_negative check (over >= 0),
  constraint predictions_bucket_not_empty check (char_length(trim(bucket)) > 0),
  constraint predictions_points_non_negative check (points >= 0)
);

comment on table public.predictions is 'User over-by-over predictions for a match innings.';
comment on column public.predictions.bucket is 'Predicted outcome bucket (e.g. "0-5", "6-10", "wicket", "boundary").';

-- ---------------------------------------------------------------------------
-- 5) chat_messages
-- ---------------------------------------------------------------------------
create table if not exists public.chat_messages (
  id         uuid primary key default gen_random_uuid(),
  match_id   uuid not null references public.matches(id) on delete cascade,
  user_id    uuid not null references public.users(id) on delete cascade,
  text       text not null,
  created_at timestamptz not null default now(),
  constraint chat_messages_text_not_empty check (char_length(trim(text)) > 0),
  constraint chat_messages_text_length check (char_length(text) <= 1000)
);

comment on table public.chat_messages is 'Fan chat messages scoped to a match.';

-- ---------------------------------------------------------------------------
-- 6) innings_summaries
-- ---------------------------------------------------------------------------
create table if not exists public.innings_summaries (
  id         uuid primary key default gen_random_uuid(),
  match_id   uuid not null references public.matches(id) on delete cascade,
  innings    smallint not null,
  summary    text not null,
  highlights jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),

  constraint innings_summaries_match_innings_unique unique (match_id, innings),
  constraint innings_summaries_innings_valid check (innings in (1, 2)),
  constraint innings_summaries_summary_not_empty check (char_length(trim(summary)) > 0),
  constraint innings_summaries_highlights_array check (jsonb_typeof(highlights) = 'array')
);

comment on table public.innings_summaries is 'AI/human-generated innings summaries and highlights.';

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
-- Balls: lookups by match and by match+seq (also supports ordered event streams).
create index if not exists idx_balls_match_id on public.balls (match_id);
create index if not exists idx_balls_match_seq on public.balls (match_id, seq);
create index if not exists idx_balls_match_innings_over on public.balls (match_id, innings, over_number, ball_number);

-- Predictions: lookups by match and by user/match/innings/over.
create index if not exists idx_predictions_match_id on public.predictions (match_id);
create index if not exists idx_predictions_user_id on public.predictions (user_id);
create index if not exists idx_predictions_match_innings_over on public.predictions (match_id, innings, over);
create index if not exists idx_predictions_match_user on public.predictions (match_id, user_id);

-- Chat messages: fetch by match in time order.
create index if not exists idx_chat_messages_match_id on public.chat_messages (match_id);
create index if not exists idx_chat_messages_match_created_at on public.chat_messages (match_id, created_at desc);

-- Innings summaries: lookup by match.
create index if not exists idx_innings_summaries_match_id on public.innings_summaries (match_id);

-- Matches: common listing filters.
create index if not exists idx_matches_status_created_at on public.matches (status, created_at desc);

-- Users: email lookup (unique constraint already creates an index, but explicit for clarity).
-- (users_email_unique creates a btree index automatically)

-- ---------------------------------------------------------------------------
-- Role protection: prevent client-side role changes
-- ---------------------------------------------------------------------------
-- This trigger blocks any update that changes the `role` column unless the
-- request is made with the Supabase service_role JWT (server-side/admin).
-- As an extra safeguard, enable RLS and do NOT grant UPDATE on `role` to
-- anon/authenticated roles (see RLS section below).
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  request_role text;
begin
  if new.role is distinct from old.role then
    -- Supabase sets this for PostgREST requests. service_role is server-only.
    request_role := current_setting('request.jwt.claim.role', true);

    -- Allow when there is no JWT role context (direct SQL / migration / service
    -- connection) or when explicitly using the service_role.
    if request_role is not null and request_role <> 'service_role' then
      raise exception 'Changing user role is not allowed.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_users_prevent_role_escalation on public.users;
create trigger trg_users_prevent_role_escalation
before update on public.users
for each row
execute function public.prevent_role_escalation();

-- ---------------------------------------------------------------------------
-- updated_at helper (optional utility for future tables; not applied to spec
-- tables since the spec defines created_at only)
-- ---------------------------------------------------------------------------
-- (intentionally omitted to keep schema aligned with the requested fields)

-- ---------------------------------------------------------------------------
-- Row Level Security (RLS)
-- ---------------------------------------------------------------------------
-- IMPORTANT:
-- - NEVER expose the Supabase service_role key in frontend code.
-- - The frontend should use only the anon/publishable key.
-- - service_role bypasses RLS; use it only on the backend server.

alter table public.users enable row level security;
alter table public.matches enable row level security;
alter table public.balls enable row level security;
alter table public.predictions enable row level security;
alter table public.chat_messages enable row level security;
alter table public.innings_summaries enable row level security;

-- USERS: users can read their own profile; admins/scorers managed server-side.
drop policy if exists "users_select_own" on public.users;
create policy "users_select_own"
on public.users
for select
to authenticated
using (id = auth.uid());

drop policy if exists "users_insert_own" on public.users;
create policy "users_insert_own"
on public.users
for insert
to authenticated
with check (id = auth.uid() and role = 'fan');

drop policy if exists "users_update_own" on public.users;
create policy "users_update_own"
on public.users
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid() and role = 'fan'); -- cannot self-assign admin/scorer role

-- MATCHES: public read; writes are server-side (service_role) only.
drop policy if exists "matches_select_public" on public.matches;
create policy "matches_select_public"
on public.matches
for select
to anon, authenticated
using (true);

-- BALLS: public read; writes are server-side (service_role) only.
drop policy if exists "balls_select_public" on public.balls;
create policy "balls_select_public"
on public.balls
for select
to anon, authenticated
using (true);

-- PREDICTIONS: users can read predictions for a match and insert their own.
drop policy if exists "predictions_select_public" on public.predictions;
create policy "predictions_select_public"
on public.predictions
for select
to anon, authenticated
using (true);

drop policy if exists "predictions_insert_own" on public.predictions;
create policy "predictions_insert_own"
on public.predictions
for insert
to authenticated
with check (user_id = auth.uid());

-- No update/delete policy for predictions from clients (immutable once submitted).

-- CHAT: public read; authenticated users can insert their own messages.
drop policy if exists "chat_messages_select_public" on public.chat_messages;
create policy "chat_messages_select_public"
on public.chat_messages
for select
to anon, authenticated
using (true);

drop policy if exists "chat_messages_insert_own" on public.chat_messages;
create policy "chat_messages_insert_own"
on public.chat_messages
for insert
to authenticated
with check (user_id = auth.uid());

-- INNINGS SUMMARIES: public read; writes server-side only.
drop policy if exists "innings_summaries_select_public" on public.innings_summaries;
create policy "innings_summaries_select_public"
on public.innings_summaries
for select
to anon, authenticated
using (true);

-- ---------------------------------------------------------------------------
-- Grants (Supabase defaults are usually fine; be explicit for clarity)
-- ---------------------------------------------------------------------------
-- Do NOT grant UPDATE(role) broadly. Column-level privilege hardening:
revoke update (role) on public.users from anon, authenticated;
grant update (name, email, password_hash) on public.users to authenticated;

-- Read access
grant select on public.matches, public.balls, public.predictions, public.chat_messages, public.innings_summaries to anon, authenticated;
grant select on public.users to authenticated;

-- Client inserts (constrained by RLS)
grant insert on public.predictions, public.chat_messages to authenticated;
grant insert on public.users to authenticated;

commit;
