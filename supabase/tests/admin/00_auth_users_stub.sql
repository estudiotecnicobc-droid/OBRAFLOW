-- auth.users mínima (lo que usan el trigger de email y las RPC del panel de administración).
\set ON_ERROR_STOP 1
create table if not exists auth.users (
  id uuid primary key,
  email text,
  created_at timestamptz not null default now(),
  last_sign_in_at timestamptz,
  email_confirmed_at timestamptz
);

create or replace function public.sync_profile_email() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  new.email := (select email from auth.users where id = new.id);
  return new;
end $$;
create or replace trigger trg_sync_profile_email before insert on public.profiles
  for each row execute function public.sync_profile_email();

create table if not exists auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid not null, status text not null);
create or replace function auth.jwt() returns jsonb language sql stable as
  $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
grant execute on function auth.jwt() to anon, authenticated, service_role;
