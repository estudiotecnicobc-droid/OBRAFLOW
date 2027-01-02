-- Revierte 20270103100000_admin_segundo_factor.sql: el administrador vuelve a entrar solo con la contraseña.
create or replace function public.is_master_admin() returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and system_role = 'master_admin'
  );
$$;
