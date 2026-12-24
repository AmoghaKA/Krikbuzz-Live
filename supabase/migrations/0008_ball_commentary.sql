-- AI-generated, one-line commentary per delivery.
-- Written asynchronously by the background commentary worker; never part of the
-- critical scoreboard / WebSocket ball broadcast transaction.

create table if not exists public.ball_commentary (
  ball_id    uuid primary key references public.balls (id) on delete cascade,
  text       text not null,
  source     text not null check (source in ('gemini', 'fallback')),
  attempts   integer not null default 1 check (attempts >= 1),
  created_at timestamptz not null default now(),
  constraint ball_commentary_text_not_empty check (char_length(trim(text)) > 0),
  constraint ball_commentary_text_one_line check (position(E'\n' in text) = 0 and position(E'\r' in text) = 0),
  constraint ball_commentary_text_length check (char_length(text) <= 240)
);

comment on table public.ball_commentary is 'One-line AI (or fallback) commentary generated asynchronously per ball.';

create index if not exists idx_ball_commentary_created_at on public.ball_commentary (created_at desc);

alter table public.ball_commentary enable row level security;

-- Public read; writes are server-side only (service_role / direct DB connection).
drop policy if exists "ball_commentary_select_public" on public.ball_commentary;
create policy "ball_commentary_select_public"
on public.ball_commentary
for select
to anon, authenticated
using (true);

grant select on public.ball_commentary to anon, authenticated;
