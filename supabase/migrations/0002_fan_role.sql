-- Krikbuzz Live - align role enum with 'fan' / 'admin' API roles
--
-- IMPORTANT (PostgreSQL 55P04): a newly added enum value cannot be used until
-- the transaction that added it has committed. Therefore this script does NOT
-- wrap ALTER TYPE ... ADD VALUE and its first usage in a single BEGIN/COMMIT.
-- Run it in Supabase SQL Editor (autocommit) or psql without -1/--single-transaction.

-- Step 1: If the legacy 'user' label exists and 'fan' does not, rename it.
-- This is a metadata-only change: existing rows with 'user' become 'fan' and
-- avoids adding a new enum value altogether.
do $$
declare
  has_fan boolean;
  has_user boolean;
begin
  select exists (
    select 1 from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    where t.typname = 'user_role' and e.enumlabel = 'fan'
  ) into has_fan;

  select exists (
    select 1 from pg_enum e
    join pg_type t on t.oid = e.enumtypid
    where t.typname = 'user_role' and e.enumlabel = 'user'
  ) into has_user;

  if has_user and not has_fan then
    execute 'alter type public.user_role rename value ''user'' to ''fan''';
  end if;
end
$$;

-- Step 2: Ensure 'fan' exists (no-op if Step 1 renamed or it already existed).
-- Because this statement commits immediately, 'fan' is safe to use below.
alter type public.user_role add value if not exists 'fan';

-- Step 3: If both 'user' and 'fan' exist from a partial previous run, migrate
-- any remaining rows off the legacy label. (PostgreSQL cannot DROP an enum
-- value, so the unused 'user' label is left harmlessly in place.)
update public.users
set role = 'fan'
where role::text = 'user';

-- Step 4: Default new users to 'fan'.
alter table public.users
  alter column role set default 'fan';

-- Step 5: Align RLS policies with 'fan' (replaces any 'user' policies).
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
with check (id = auth.uid() and role = 'fan');
