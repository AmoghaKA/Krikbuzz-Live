-- Enforce Supabase Auth as the sole owner of user identity at the database level:
-- every public.users profile must reference an existing auth.users row and is
-- deleted automatically if that Auth user is deleted (no orphan profiles).

begin;

delete from public.users u
where not exists (select 1 from auth.users a where a.id = u.id);

alter table public.users
  drop constraint if exists users_id_auth_users_fk;

alter table public.users
  add constraint users_id_auth_users_fk
  foreign key (id) references auth.users (id) on delete cascade;

commit;
