-- F1 · Funciones del panel de administración: solo master_admin, y números correctos.
-- Corre después de 10_system_role_guard.sql (reusa admin a1 y comunes c1/c2).
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- Datos: dos empresas.
--   Empresa X (dueño c1): una obra propia con 12 ítems + la obra de ejemplo con 3 ítems; trial vencido.
--   Empresa Y (dueño c2): solo la obra de ejemplo; trial vigente que vence en 3 días.
--   Usuario d1: registrado sin perfil ni empresa, sin confirmar el email.
insert into auth.users (id, email, created_at, last_sign_in_at, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000d1', 'sinperfil@test.local', now() - interval '40 days', null, null);
update auth.users set created_at = now() - interval '2 days', last_sign_in_at = now() - interval '2 hours', email_confirmed_at = now()
  where id in ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c2');
update auth.users set created_at = now() - interval '200 days', last_sign_in_at = now() - interval '20 days', email_confirmed_at = now()
  where id = '00000000-0000-0000-0000-0000000000a1';

insert into public.organizations (id, name) values
  ('00000000-0000-0000-0000-00000000000a', 'Empresa X'),
  ('00000000-0000-0000-0000-00000000000b', 'Empresa Y');
insert into public.organization_members (organization_id, user_id, role) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000c1', 'owner'),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000c2', 'owner'),
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'owner');
insert into public.organization_subscriptions (organization_id, status, trial_ends_at) values
  ('00000000-0000-0000-0000-00000000000a', 'trialing', now() - interval '5 days'),
  ('00000000-0000-0000-0000-00000000000b', 'trialing', now() + interval '3 days');
insert into public.projects (id, organization_id, name, start_date) values
  ('00000000-0000-0000-0000-0000000001a1', '00000000-0000-0000-0000-00000000000a', 'Vivienda Pérez', current_date),
  ('00000000-0000-0000-0000-0000000001a2', '00000000-0000-0000-0000-00000000000a', 'Casa de ejemplo — vivienda PB 70 m²', current_date),
  ('00000000-0000-0000-0000-0000000001b1', '00000000-0000-0000-0000-00000000000b', 'Casa de ejemplo — vivienda PB 70 m²', current_date);
insert into public.budget_items (project_id, organization_id, task_id)
  select '00000000-0000-0000-0000-0000000001a1', '00000000-0000-0000-0000-00000000000a', gen_random_uuid() from generate_series(1, 12);
insert into public.budget_items (project_id, organization_id, task_id)
  select '00000000-0000-0000-0000-0000000001a2', '00000000-0000-0000-0000-00000000000a', gen_random_uuid() from generate_series(1, 3);
insert into public.audit_log (actor_id, operation, entity, entity_id) values
  ('00000000-0000-0000-0000-0000000000a1', 'UPDATE', 'master_tasks', 'x'),
  ('00000000-0000-0000-0000-0000000000a1', 'UPDATE', 'master_tasks', 'y');

create function pg_temp.expect_denied(p_sql text, p_label text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'FALLA: % debía rechazarse y se ejecutó', p_label;
exception when insufficient_privilege then
  raise notice 'ok: % rechazado', p_label;
end $$;

-- 1) Usuario común: todo rechazado
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.expect_denied('select public.admin_overview()', 'admin_overview (común)');
select pg_temp.expect_denied('select * from public.admin_list_users()', 'admin_list_users (común)');
select pg_temp.expect_denied('select * from public.admin_list_organizations()', 'admin_list_organizations (común)');
select pg_temp.expect_denied('select public.admin_health()', 'admin_health (común)');
select pg_temp.expect_denied('select * from public.admin_catalog_activity()', 'admin_catalog_activity (común)');
reset role;

-- 2) Anónimo: sin permiso de ejecución
set role anon;
set request.jwt.claim.sub = '';
select pg_temp.expect_denied('select public.admin_overview()', 'admin_overview (anon)');
select pg_temp.expect_denied('select * from public.admin_list_users()', 'admin_list_users (anon)');
reset role;

-- 3) master_admin: números esperados
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$
declare
  r jsonb := public.admin_overview();
  h jsonb := public.admin_health();
  n int;
begin
  if (r->>'usuarios_total')::int <> 4 then raise exception 'FALLA usuarios_total: %', r->>'usuarios_total'; end if;
  if (r->>'altas_7d')::int <> 2 then raise exception 'FALLA altas_7d: %', r->>'altas_7d'; end if;
  if (r->>'ingresos_7d')::int <> 2 then raise exception 'FALLA ingresos_7d: %', r->>'ingresos_7d'; end if;
  if (r->>'ingresos_30d')::int <> 3 then raise exception 'FALLA ingresos_30d: %', r->>'ingresos_30d'; end if;
  if (r->>'cuentas_total')::int <> 2 then raise exception 'FALLA cuentas_total'; end if;
  if (r->>'cuentas_con_obra_propia')::int <> 1 then raise exception 'FALLA cuentas_con_obra_propia'; end if;
  if (r->>'obras_total')::int <> 1 then raise exception 'FALLA obras_total: %', r->>'obras_total'; end if;
  if (r->>'obras_ejemplo')::int <> 2 then raise exception 'FALLA obras_ejemplo'; end if;
  if (r->>'items_presupuesto_total')::int <> 12 then raise exception 'FALLA items: %', r->>'items_presupuesto_total'; end if;
  if (r->>'trials_vencidos')::int <> 1 then raise exception 'FALLA trials_vencidos'; end if;
  if (r->>'trials_vencen_7d')::int <> 1 then raise exception 'FALLA trials_vencen_7d'; end if;
  if jsonb_array_length(r->'altas_por_semana') <> 12 then raise exception 'FALLA altas_por_semana'; end if;
  if (r->'embudo'->>'registrados')::int <> 4
     or (r->'embudo'->>'email_confirmado')::int <> 3
     or (r->'embudo'->>'con_obra_propia')::int <> 2      -- c1 y a1 (ambos en Empresa X)
     or (r->'embudo'->>'con_10_items')::int <> 2 then
    raise exception 'FALLA embudo: %', r->'embudo';
  end if;

  if jsonb_array_length(h->'usuarios_sin_perfil') <> 1 then raise exception 'FALLA usuarios_sin_perfil: %', h; end if;
  if jsonb_array_length(h->'cuentas_sin_obra_propia') <> 1 then raise exception 'FALLA cuentas_sin_obra_propia'; end if;
  if (h->>'trials_vencidos_en_trialing')::int <> 1 then raise exception 'FALLA trials_vencidos_en_trialing'; end if;

  select count(*) into n from public.admin_list_users();
  if n <> 4 then raise exception 'FALLA admin_list_users devuelve % filas', n; end if;
  if not exists (select 1 from public.admin_list_users() u
                 where u.email = 'comun@test.local' and u.organization_name = 'Empresa X'
                   and u.obras = 1 and u.obras_ejemplo = 1 and u.items_presupuesto = 12 and u.trial_vencido) then
    raise exception 'FALLA fila de comun@test.local';
  end if;
  if not exists (select 1 from public.admin_list_users() u
                 where u.email = 'sinperfil@test.local' and not u.has_profile and u.organization_id is null
                   and not u.email_confirmed) then
    raise exception 'FALLA fila de sinperfil@test.local';
  end if;

  select count(*) into n from public.admin_list_organizations();
  if n <> 2 then raise exception 'FALLA admin_list_organizations devuelve % filas', n; end if;
  if not exists (select 1 from public.admin_list_organizations() o
                 where o.name = 'Empresa X' and o.miembros = 2 and o.owner_email is not null
                   and o.obras = 1 and o.obras_ejemplo = 1 and o.items_presupuesto = 12
                   and o.trial_vencido and o.ultima_actividad is not null) then
    raise exception 'FALLA fila de Empresa X';
  end if;
  if not exists (select 1 from public.admin_list_organizations() o
                 where o.name = 'Empresa Y' and o.obras = 0 and o.obras_ejemplo = 1 and not o.trial_vencido) then
    raise exception 'FALLA fila de Empresa Y';
  end if;

  if not exists (select 1 from public.admin_catalog_activity() a
                 where a.entidad = 'master_tasks' and a.operacion = 'UPDATE' and a.cantidad = 2
                   and a.actor_email = 'admin@test.local') then
    raise exception 'FALLA admin_catalog_activity';
  end if;
end $$;
reset role;

select 'OK 20_admin_rpc';
