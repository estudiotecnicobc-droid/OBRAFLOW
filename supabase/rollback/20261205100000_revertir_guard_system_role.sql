-- Revierte 20261205100000_profiles_system_role_guard.sql (vuelve a dejar abierta la escalada: usar solo ante una falla grave).
drop trigger if exists trg_guard_profiles_system_role on public.profiles;
drop function if exists public.guard_profiles_system_role();
revoke update (full_name, default_organization_id) on table public.profiles from authenticated;
grant all on table public.profiles to anon, authenticated;
