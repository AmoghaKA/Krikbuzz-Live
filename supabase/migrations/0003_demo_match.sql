-- Krikbuzz Live - public match identifier + demo match & ball-by-ball seed
-- Run after 0001_init.sql (and 0002_fan_role.sql if upgrading an older DB).
-- Autocommit mode (Supabase SQL Editor default).

-- 1) Public identifier used in API URLs (/api/matches/:id).
--    Database primary key stays UUID; public_id provides stable readable IDs like "demo".
alter table public.matches
  add column if not exists public_id text unique default gen_random_uuid()::text;

alter table public.matches
  drop constraint if exists matches_public_id_not_empty;
alter table public.matches
  add constraint matches_public_id_not_empty check (char_length(trim(public_id)) > 0);

create index if not exists idx_matches_public_id on public.matches (public_id);

-- 2) Seed demo match (id "demo").
insert into public.matches (public_id, team1, team2, status, current_innings)
values ('demo', 'India', 'Australia', 'live', 2)
on conflict (public_id) do nothing;

-- 3) Seed ball-by-ball events with strictly increasing, unique seq per match.
--    Innings 1: Australia batting (24 legal balls, 4.0 overs).
--    Innings 2: India batting (17 legal balls + 1 wide, 2.5 overs).
with demo as (
  select id from public.matches where public_id = 'demo'
),
seed(seq, innings, over_number, ball_number, batsman, bowler, runs, extras, wickets, is_legal, event_type) as (
  values
    -- Innings 1, over 0 (Bumrah)
    (1,  1, 0, 1, 'David Warner',   'Jasprit Bumrah',    0, 0, 0, true,  'dot'),
    (2,  1, 0, 2, 'David Warner',   'Jasprit Bumrah',    4, 0, 0, true,  'boundary'),
    (3,  1, 0, 3, 'David Warner',   'Jasprit Bumrah',    1, 0, 0, true,  'run'),
    (4,  1, 0, 4, 'Mitchell Marsh', 'Jasprit Bumrah',    6, 0, 0, true,  'six'),
    (5,  1, 0, 5, 'Mitchell Marsh', 'Jasprit Bumrah',    0, 0, 0, true,  'dot'),
    (6,  1, 0, 6, 'Mitchell Marsh', 'Jasprit Bumrah',    1, 0, 0, true,  'run'),
    -- Innings 1, over 1 (Siraj)
    (7,  1, 1, 1, 'Mitchell Marsh', 'Mohammed Siraj',    1, 0, 0, true,  'run'),
    (8,  1, 1, 2, 'David Warner',   'Mohammed Siraj',    4, 0, 0, true,  'boundary'),
    (9,  1, 1, 3, 'David Warner',   'Mohammed Siraj',    0, 0, 0, true,  'dot'),
    (10, 1, 1, 4, 'David Warner',   'Mohammed Siraj',    0, 0, 1, true,  'wicket'),
    (11, 1, 1, 5, 'Steve Smith',    'Mohammed Siraj',    2, 0, 0, true,  'run'),
    (12, 1, 1, 6, 'Steve Smith',    'Mohammed Siraj',    1, 0, 0, true,  'run'),
    -- Innings 1, over 2 (Kuldeep)
    (13, 1, 2, 1, 'Steve Smith',         'Kuldeep Yadav', 1, 0, 0, true,  'run'),
    (14, 1, 2, 2, 'Marnus Labuschagne', 'Kuldeep Yadav', 0, 0, 0, true,  'dot'),
    (15, 1, 2, 3, 'Marnus Labuschagne', 'Kuldeep Yadav', 4, 0, 0, true,  'boundary'),
    (16, 1, 2, 4, 'Marnus Labuschagne', 'Kuldeep Yadav', 1, 0, 0, true,  'run'),
    (17, 1, 2, 5, 'Steve Smith',        'Kuldeep Yadav', 1, 0, 0, true,  'run'),
    (18, 1, 2, 6, 'Steve Smith',        'Kuldeep Yadav', 6, 0, 0, true,  'six'),
    -- Innings 1, over 3 (Axar)
    (19, 1, 3, 1, 'Steve Smith',        'Axar Patel', 1, 0, 0, true, 'run'),
    (20, 1, 3, 2, 'Marnus Labuschagne', 'Axar Patel', 4, 0, 0, true, 'boundary'),
    (21, 1, 3, 3, 'Marnus Labuschagne', 'Axar Patel', 6, 0, 0, true, 'six'),
    (22, 1, 3, 4, 'Marnus Labuschagne', 'Axar Patel', 0, 0, 0, true, 'dot'),
    (23, 1, 3, 5, 'Marnus Labuschagne', 'Axar Patel', 2, 0, 0, true, 'run'),
    (24, 1, 3, 6, 'Marnus Labuschagne', 'Axar Patel', 1, 0, 0, true, 'run'),
    -- Innings 2, over 0 (Starc)
    (25, 2, 0, 1, 'Rohit Sharma', 'Mitchell Starc', 1, 0, 0, true,  'run'),
    (26, 2, 0, 2, 'Virat Kohli',  'Mitchell Starc', 4, 0, 0, true,  'boundary'),
    (27, 2, 0, 3, 'Virat Kohli',  'Mitchell Starc', 0, 0, 0, true,  'dot'),
    (28, 2, 0, 4, 'Virat Kohli',  'Mitchell Starc', 6, 0, 0, true,  'six'),
    (29, 2, 0, 5, 'Virat Kohli',  'Mitchell Starc', 1, 0, 0, true,  'run'),
    (30, 2, 0, 6, 'Rohit Sharma', 'Mitchell Starc', 0, 1, 0, false, 'wide'),
    (31, 2, 0, 6, 'Rohit Sharma', 'Mitchell Starc', 2, 0, 0, true,  'run'),
    -- Innings 2, over 1 (Cummins)
    (32, 2, 1, 1, 'Rohit Sharma', 'Pat Cummins', 4, 0, 0, true,  'boundary'),
    (33, 2, 1, 2, 'Rohit Sharma', 'Pat Cummins', 0, 0, 0, true,  'dot'),
    (34, 2, 1, 3, 'Rohit Sharma', 'Pat Cummins', 0, 0, 1, true,  'wicket'),
    (35, 2, 1, 4, 'Rishabh Pant', 'Pat Cummins', 1, 0, 0, true,  'run'),
    (36, 2, 1, 5, 'Virat Kohli',  'Pat Cummins', 4, 0, 0, true,  'boundary'),
    (37, 2, 1, 6, 'Virat Kohli',  'Pat Cummins', 1, 0, 0, true,  'run'),
    -- Innings 2, over 2 (Zampa)
    (38, 2, 2, 1, 'Virat Kohli',  'Adam Zampa', 6, 0, 0, true, 'six'),
    (39, 2, 2, 2, 'Virat Kohli',  'Adam Zampa', 1, 0, 0, true, 'run'),
    (40, 2, 2, 3, 'Rishabh Pant', 'Adam Zampa', 4, 0, 0, true, 'boundary'),
    (41, 2, 2, 4, 'Rishabh Pant', 'Adam Zampa', 2, 0, 0, true, 'run'),
    (42, 2, 2, 5, 'Rishabh Pant', 'Adam Zampa', 1, 0, 0, true, 'run')
)
insert into public.balls
  (match_id, seq, innings, over_number, ball_number, batsman, bowler, runs, extras, wickets, is_legal, event_type)
select demo.id, s.seq, s.innings, s.over_number, s.ball_number,
       s.batsman, s.bowler, s.runs, s.extras, s.wickets, s.is_legal,
       s.event_type::public.ball_event_type
from seed s
cross join demo
on conflict (match_id, seq) do nothing;
