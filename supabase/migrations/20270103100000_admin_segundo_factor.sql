-- Segundo factor del administrador: si la cuenta tiene uno activo, is_master_admin() es verdadero solo en las
-- sesiones que lo usaron (aal2). Alcanza a las funciones admin_* y a las políticas que escriben el catálogo general.
-- Sin un factor activo, todo sigue igual: la app lo ofrece al abrir el panel.
-- Si se pierde el teléfono: borrar el factor desde Supabase (Authentication › Users, o auth.mfa_factors).
-- Rollback: supabase/rollback/20270103100000_revertir_admin_segundo_factor.sql
create or replace function public.is_master_admin() returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.system_role = 'master_admin'
  ) and (
    coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
  );
$$;
