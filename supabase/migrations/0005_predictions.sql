-- Krikbuzz Live - prediction scoring/status constraints.
-- Autocommit mode (Supabase SQL Editor default).

alter table public.predictions
  add column if not exists status text not null default 'pending',
  add column if not exists actual_runs integer,
  add column if not exists scored_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'predictions_bucket_valid') then
    alter table public.predictions
      add constraint predictions_bucket_valid check (bucket in ('0-5', '6-10', '11+'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'predictions_status_valid') then
    alter table public.predictions
      add constraint predictions_status_valid check (status in ('pending', 'scored'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'predictions_actual_runs_valid') then
    alter table public.predictions
      add constraint predictions_actual_runs_valid check (actual_runs is null or actual_runs >= 0);
  end if;

  if not exists (select 1 from pg_constraint where conname = 'predictions_scored_consistency') then
    alter table public.predictions
      add constraint predictions_scored_consistency check (
        (status = 'pending' and actual_runs is null and scored_at is null)
        or
        (status = 'scored' and actual_runs is not null and scored_at is not null)
      );
  end if;
end
$$;

create index if not exists idx_predictions_match_status
  on public.predictions (match_id, status, innings, over);
