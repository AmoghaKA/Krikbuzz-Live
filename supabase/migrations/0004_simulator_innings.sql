-- Krikbuzz Live - allow ongoing demo innings pairs for the ball simulator.
-- The demo match runs continuously: innings 1->2->3->4... within the same match
-- row so sequence numbers stay strictly increasing forever without deleting data.
-- Autocommit mode (Supabase SQL Editor default).

do $$
begin
  if exists (select 1 from pg_constraint where conname = 'matches_current_innings_valid') then
    alter table public.matches drop constraint matches_current_innings_valid;
  end if;
  alter table public.matches
    add constraint matches_current_innings_valid check (current_innings between 1 and 32767);

  if exists (select 1 from pg_constraint where conname = 'balls_innings_valid') then
    alter table public.balls drop constraint balls_innings_valid;
  end if;
  alter table public.balls
    add constraint balls_innings_valid check (innings between 1 and 32767);

  if exists (select 1 from pg_constraint where conname = 'predictions_innings_valid') then
    alter table public.predictions drop constraint predictions_innings_valid;
  end if;
  alter table public.predictions
    add constraint predictions_innings_valid check (innings between 1 and 32767);

  if exists (select 1 from pg_constraint where conname = 'innings_summaries_innings_valid') then
    alter table public.innings_summaries drop constraint innings_summaries_innings_valid;
  end if;
  alter table public.innings_summaries
    add constraint innings_summaries_innings_valid check (innings between 1 and 32767);
end
$$;
