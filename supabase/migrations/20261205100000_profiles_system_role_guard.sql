-- Cierra la autopromoción a master_admin desde el cliente.
--
-- Antes: profiles_update_own (id = auth.uid()) + GRANT ALL a anon/authenticated dejaban que
-- cualquier usuario ejecutara `update profiles set system_role = 'master_admin' where id = auth.uid()`
-- (o insertara su perfil ya como master_admin) y obtuviera escritura sobre el catálogo maestro.
--
-- Ahora:
--   1. El cliente (anon / authenticated) solo puede actualizar full_name y default_organization_id
--      de su propio perfil. No puede insertar ni borrar perfiles: se crean con bootstrap_organization
--      (SECURITY DEFINER).
--   2. Trigger de defensa en profundidad: aunque a futuro se vuelva a otorgar UPDATE/INSERT completo,
--      un rol de cliente no puede fijar ni cambiar system_role.
--
-- La app no escribe en profiles desde el cliente (solo lee); bootstrap_organization y
-- sync_profile_email corren como postgres y no se ven afectados.
-- Rollback: supabase/rollback/20261205100000_revertir_guard_system_role.sql

create or replace function public.guard_profiles_system_role()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- current_user es el rol que ejecuta la sentencia: anon/authenticated desde la app;
  -- postgres dentro de funciones SECURITY DEFINER; service_role desde el servidor.
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.system_role := 'user';
  elsif new.system_role is distinct from old.system_role then
    raise exception 'system_role no se puede modificar desde la aplicación'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_profiles_system_role on public.profiles;
create trigger trg_guard_profiles_system_role
  before insert or update on public.profiles
  for each row execute function public.guard_profiles_system_role();

revoke insert, update, delete, truncate on table public.profiles from anon, authenticated;
grant update (full_name, default_organization_id) on table public.profiles to authenticated;
