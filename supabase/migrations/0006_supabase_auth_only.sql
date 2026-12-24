-- Make Supabase Auth (auth.users) the single source of truth for user identity
-- and credentials. public.users is only the application profile/role table,
-- created automatically by a trigger when an auth.users row is inserted.

begin;

-- Passwords are managed exclusively by Supabase Auth; no bcrypt hash is stored here.
alter table public.users alter column password_hash drop not null;
alter table public.users drop constraint if exists users_password_hash_not_empty;

-- Automatically create the application profile for every new Supabase Auth user.
-- Role always defaults to 'fan' and cannot come from client input.
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_email text;
  v_name text;
begin
  v_email := lower(coalesce(new.email, ''));
  v_name := coalesce(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''), split_part(v_email, '@', 1), 'Fan');

  insert into public.users (id, name, email, role)
  values (new.id, left(v_name, 100), v_email, 'fan')
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_auth_user();

-- Remove stale profiles left over from the pre-Supabase-Auth custom auth flow.
-- These have no matching auth.users row and caused false "email already exists" errors.
delete from public.users u
where not exists (select 1 from auth.users a where a.id = u.id);

commit;
