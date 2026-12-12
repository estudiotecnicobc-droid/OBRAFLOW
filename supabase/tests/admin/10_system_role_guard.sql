-- Prompt 0 · Un usuario común no puede volverse master_admin.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@test.local'),
  ('00000000-0000-0000-0000-0000000000c1', 'comun@test.local'),
  ('00000000-0000-0000-0000-0000000000c2', 'nuevo@test.local');
insert into public.profiles (id, full_name, system_role) values
  ('00000000-0000-0000-0000-0000000000a1', 'Admin', 'master_admin'),
  ('00000000-0000-0000-0000-0000000000c1', 'Común', 'user');

create function pg_temp.expect_denied(p_sql text, p_label text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'FALLA: % debía rechazarse y se ejecutó', p_label;
exception when insufficient_privilege then
  raise notice 'ok: % rechazado', p_label;
end $$;

-- Usuario común
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';

select pg_temp.expect_denied(
  $q$update public.profiles set system_role = 'master_admin' where id = auth.uid()$q$,
  'autopromoción por UPDATE');
select pg_temp.expect_denied(
  $q$update public.profiles set email = 'otro@x.com' where id = auth.uid()$q$,
  'cambio de email por UPDATE');

update public.profiles set full_name = 'Común editado' where id = auth.uid();

do $$ begin
  if not exists (select 1 from public.profiles where id = auth.uid() and full_name = 'Común editado') then
    raise exception 'FALLA: el usuario no pudo editar su full_name';
  end if;
  if public.is_master_admin() then
    raise exception 'FALLA: el usuario común quedó como master_admin';
  end if;
end $$;

-- Usuario sin perfil intenta crearlo ya como master_admin
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.expect_denied(
  $q$insert into public.profiles (id, full_name, system_role) values (auth.uid(), 'x', 'master_admin')$q$,
  'INSERT de perfil propio');

reset role;

-- Una función SECURITY DEFINER (como bootstrap_organization) sigue creando perfiles
create function public._t_bootstrap(p_name text) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  insert into public.profiles (id, full_name) values (auth.uid(), p_name)
  on conflict (id) do update set full_name = excluded.full_name;
end $$;
grant execute on function public._t_bootstrap(text) to authenticated;

set role authenticated;
select public._t_bootstrap('Nuevo');
reset role;

do $$ begin
  if not exists (select 1 from public.profiles
                 where id = '00000000-0000-0000-0000-0000000000c2'
                   and system_role = 'user' and email = 'nuevo@test.local') then
    raise exception 'FALLA: bootstrap no creó el perfil con system_role user y email sincronizado';
  end if;
  if (select count(*) from public.profiles where system_role = 'master_admin') <> 1 then
    raise exception 'FALLA: cambió la cantidad de master_admin';
  end if;
end $$;

-- El admin sigue siendo admin y tampoco puede tocar su rol desde la app (se cambia solo por SQL de servidor)
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ begin
  if not public.is_master_admin() then raise exception 'FALLA: el admin perdió master_admin'; end if;
end $$;
select pg_temp.expect_denied(
  $q$update public.profiles set system_role = 'user' where id = auth.uid()$q$,
  'cambio de rol del propio admin desde la app');
reset role;

-- Desde el servidor (postgres) sí se puede promover
update public.profiles set system_role = 'tester' where id = '00000000-0000-0000-0000-0000000000c1';
update public.profiles set system_role = 'user'   where id = '00000000-0000-0000-0000-0000000000c1';

select 'OK 10_system_role_guard';
