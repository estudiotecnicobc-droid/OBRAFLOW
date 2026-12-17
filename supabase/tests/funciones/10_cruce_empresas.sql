-- C-002 · Funciones SECURITY DEFINER con parámetro de organización: nadie ajeno a la empresa B
-- puede ejecutarlas sobre B, y el dueño de B sí (control positivo, evita una prueba «vacía»).
-- Actores: ua = dueño de A · uv = lector (viewer) de B · uz = usuario sin empresa · anon · ub = dueño de B.
-- Cada llamada se deshace al terminar, así que los casos no se contaminan entre sí.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create schema _f;
grant usage on schema _f to public;

create table _f.ids (k text primary key, v uuid);
insert into _f.ids values
  ('A',  '00000000-0000-0000-0000-00000000000a'), ('B',  '00000000-0000-0000-0000-00000000000b'),
  ('ua', '00000000-0000-0000-0000-0000000000a1'), ('ub', '00000000-0000-0000-0000-0000000000b1'),
  ('uv', '00000000-0000-0000-0000-0000000000b2'), ('uz', '00000000-0000-0000-0000-0000000000c1'),
  ('catG', '00000000-0000-0000-0000-0000000000d1'), ('resG', '00000000-0000-0000-0000-0000000000d2'),
  ('mtG',  '00000000-0000-0000-0000-0000000000d3');
grant select on _f.ids to public;

-- Siembra (superusuario): dos empresas, un lector en B, catálogo global con un APU y datos de B.
insert into public.organizations (id, name) values
  ('00000000-0000-0000-0000-00000000000a', 'Empresa A'), ('00000000-0000-0000-0000-00000000000b', 'Empresa B');
insert into public.organization_members (organization_id, user_id, role) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'owner'),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000b1', 'owner'),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000b2', 'viewer');
insert into public.catalogs (id, name, type, organization_id) values
  ('00000000-0000-0000-0000-0000000000d1', 'Catálogo global', 'global', null);
insert into public.resources (id, catalog_id, organization_id, code, name, unit, base_cost, type) values
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000d1', null, 'MAT-CEM', 'Cemento Portland', 'kg', 250, 'MATERIAL');
insert into public.master_tasks (id, organization_id, code, name, unit, category) values
  ('00000000-0000-0000-0000-0000000000d3', null, 'APU-001', 'Contrapiso de cascotes', 'm2', 'Contrapisos');
insert into public.catalog_task_yields (master_task_id, resource_id, quantity) values
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000d2', 12);
insert into public.master_materials (organization_id, name, unit, is_active) values
  ('00000000-0000-0000-0000-00000000000b', 'Cemento Portland CPN 40', 'kg', true);
insert into public.organization_subscriptions (organization_id, plan_id, status) values
  ('00000000-0000-0000-0000-00000000000b', 'starter', 'trialing');
insert into public.plan_entitlements (plan_id, feature_key, feature_type, numeric_value) values
  ('starter', 'max_projects', 'numeric', 3);

create function _f.actuar(p_actor text) returns void language plpgsql as $$
begin
  if p_actor = 'anon' then
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('request.jwt.claim.role', 'anon', true);
    execute 'set local role anon';
  else
    perform set_config('request.jwt.claim.sub', (select v::text from _f.ids where k = p_actor), true);
    perform set_config('request.jwt.claim.role', 'authenticated', true);
    execute 'set local role authenticated';
  end if;
end $$;

-- Ejecuta «select <expr>::text» como el actor y deshace todo.
-- estado = 'ok' si terminó sin error (resultado = valor devuelto); si no, el SQLSTATE (resultado = mensaje).
create function _f.llamar(p_actor text, p_expr text, out estado text, out resultado text) language plpgsql as $$
declare v text;
begin
  begin
    perform _f.actuar(p_actor);
    execute format('select (%s)::text', p_expr) into v;
    raise exception using errcode = 'P0099', message = coalesce(v, '<null>');
  exception
    when sqlstate 'P0099' then estado := 'ok'; resultado := sqlerrm;
    when others then estado := sqlstate; resultado := sqlerrm;
  end;
  execute 'reset role';
end $$;

-- esperado: 'bloqueado' (cualquier error), '42501' (error de permisos), 'nulo' (devuelve NULL sin error)
--           o 'control' (termina bien y el resultado contiene el texto de control_contiene).
create table _f.casos (orden serial, funcion text, actor text, expr text, esperado text, control_contiene text);

insert into _f.casos (funcion, actor, expr, esperado, control_contiene) values
 -- apply_commercial_rules(p_org_id text): exige owner/admin/editor de la empresa
 ('apply_commercial_rules', 'ua',   $$public.apply_commercial_rules('00000000-0000-0000-0000-00000000000b')$$, '42501', null),
 ('apply_commercial_rules', 'uv',   $$public.apply_commercial_rules('00000000-0000-0000-0000-00000000000b')$$, '42501', null),
 ('apply_commercial_rules', 'uz',   $$public.apply_commercial_rules('00000000-0000-0000-0000-00000000000b')$$, '42501', null),
 ('apply_commercial_rules', 'anon', $$public.apply_commercial_rules('00000000-0000-0000-0000-00000000000b')$$, '42501', null),
 ('apply_commercial_rules', 'ub',   $$public.apply_commercial_rules('00000000-0000-0000-0000-00000000000b')$$, 'control', '"master_materials_updated": 1'),
 -- clone_master_task_to_org(p_master_task_id, p_organization_id): copia un APU global a la empresa
 ('clone_master_task_to_org', 'ua',   $$public.clone_master_task_to_org('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-00000000000b')$$, 'bloqueado', null),
 ('clone_master_task_to_org', 'uv',   $$public.clone_master_task_to_org('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-00000000000b')$$, 'bloqueado', null),
 ('clone_master_task_to_org', 'uz',   $$public.clone_master_task_to_org('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-00000000000b')$$, 'bloqueado', null),
 ('clone_master_task_to_org', 'anon', $$public.clone_master_task_to_org('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-00000000000b')$$, '42501', null),
 ('clone_master_task_to_org', 'ub',   $$public.clone_master_task_to_org('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-00000000000b')$$, 'control', '"created": true'),
 -- import_global_catalog_to_org(p_organization_id, …): importa el catálogo global a la empresa
 ('import_global_catalog_to_org', 'ua',   $$public.import_global_catalog_to_org('00000000-0000-0000-0000-00000000000b')$$, 'bloqueado', null),
 ('import_global_catalog_to_org', 'uv',   $$public.import_global_catalog_to_org('00000000-0000-0000-0000-00000000000b')$$, 'bloqueado', null),
 ('import_global_catalog_to_org', 'uz',   $$public.import_global_catalog_to_org('00000000-0000-0000-0000-00000000000b')$$, 'bloqueado', null),
 ('import_global_catalog_to_org', 'anon', $$public.import_global_catalog_to_org('00000000-0000-0000-0000-00000000000b')$$, '42501', null),
 ('import_global_catalog_to_org', 'ub',   $$public.import_global_catalog_to_org('00000000-0000-0000-0000-00000000000b')$$, 'control', '"tasks_created": 1'),
 ('import_global_catalog_to_org', 'ua',   $$public.import_global_catalog_to_org('00000000-0000-0000-0000-00000000000b', 'prices_only', null, null, null, 'overwrite_all')$$, 'bloqueado', null),
 -- get_org_entitlements(p_org_id): solo miembros leen el plan de la empresa
 ('get_org_entitlements', 'ua',   $$public.get_org_entitlements('00000000-0000-0000-0000-00000000000b')$$, 'nulo', null),
 ('get_org_entitlements', 'uz',   $$public.get_org_entitlements('00000000-0000-0000-0000-00000000000b')$$, 'nulo', null),
 ('get_org_entitlements', 'anon', $$public.get_org_entitlements('00000000-0000-0000-0000-00000000000b')$$, '42501', null),
 ('get_org_entitlements', 'uv',   $$public.get_org_entitlements('00000000-0000-0000-0000-00000000000b')$$, 'control', '"max_projects": 3'),
 ('get_org_entitlements', 'ub',   $$public.get_org_entitlements('00000000-0000-0000-0000-00000000000b')$$, 'control', '"max_projects": 3');

create table _f.res (orden int, funcion text, actor text, esperado text, estado text, resultado text, ok boolean);

do $$
declare c record; r record; v_ok boolean;
begin
  for c in select * from _f.casos order by orden loop
    select * into r from _f.llamar(c.actor, c.expr);
    v_ok := case c.esperado
      when 'bloqueado' then r.estado <> 'ok'
      when '42501'     then r.estado = '42501'
      when 'nulo'      then r.estado = 'ok' and r.resultado = '<null>'
      when 'control'   then r.estado = 'ok' and position(c.control_contiene in r.resultado) > 0
    end;
    insert into _f.res values (c.orden, c.funcion, c.actor, c.esperado, r.estado, left(r.resultado, 160), v_ok);
  end loop;
end $$;

\echo
\echo '== Funciones privilegiadas contra otra empresa (C-002) =='
select funcion, actor, esperado, estado, case when ok then 'ok' else 'FALLA' end as resultado,
       case when not ok then resultado end as detalle
from _f.res order by orden;

-- Nada de B cambió con los intentos (todos se deshicieron) y los datos de partida siguen intactos.
do $$
declare v_fallas text;
begin
  select string_agg(format('%s / %s: esperado %s, obtuvo %s (%s)', funcion, actor, esperado, estado, resultado), E'\n')
    into v_fallas from _f.res where not ok;
  if (select count(*) from public.master_tasks where organization_id = '00000000-0000-0000-0000-00000000000b') <> 0
     or (select count(*) from public.catalogs where organization_id = '00000000-0000-0000-0000-00000000000b') <> 0
     or (select count(*) from public.master_materials where organization_id = '00000000-0000-0000-0000-00000000000b' and conversion_factor is not null) <> 0 then
    v_fallas := coalesce(v_fallas || E'\n', '') || 'quedaron cambios en la empresa B después de las pruebas';
  end if;
  if (select count(*) from _f.res) <> (select count(*) from _f.casos) then
    v_fallas := coalesce(v_fallas || E'\n', '') || 'no se corrieron todos los casos';
  end if;
  if v_fallas is not null then
    raise exception E'Funciones privilegiadas: fallas\n%', v_fallas;
  end if;
  raise notice 'Funciones privilegiadas: % casos ok, sin acceso cruzado entre empresas', (select count(*) from _f.res);
end $$;
