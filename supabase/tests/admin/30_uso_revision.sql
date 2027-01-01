-- F2/F3 · Uso, revisión de obras, problemas, errores, visitas y acciones. Corre después de 20_admin_rpc.sql.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create function pg_temp.expect_denied(p_sql text, p_label text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'FALLA: % debía rechazarse y se ejecutó', p_label;
exception when insufficient_privilege then
  raise notice 'ok: % rechazado', p_label;
end $$;
create function pg_temp.igual(p_real anyelement, p_esperado anyelement, p_label text) returns void language plpgsql as $$
begin
  if p_real is distinct from p_esperado then raise exception 'FALLA %: dio % y se esperaba %', p_label, p_real, p_esperado; end if;
end $$;

-- 1) Triggers: el usuario común carga datos y queda registrado, agrupado
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
insert into public.projects (id, organization_id, name, start_date, profit_pct, ggd_pct, ggi_pct, tax_pct)
  values ('00000000-0000-0000-0000-0000000001a3', '00000000-0000-0000-0000-00000000000a', 'Ampliación', current_date, 0.1, 0.05, 0.05, 0.21);
insert into public.tasks (id, organization_id, name, unit, labor_cost) values
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-00000000000a', 'Contrapiso', 'm2', 100),
  ('00000000-0000-0000-0000-00000000f002', '00000000-0000-0000-0000-00000000000a', 'Sin precio', 'm2', 0);
insert into public.budget_items (project_id, organization_id, task_id, quantity) values
  ('00000000-0000-0000-0000-0000000001a3', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000f001', 10),
  ('00000000-0000-0000-0000-0000000001a3', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000f001', 0);
insert into public.budget_items (project_id, organization_id, task_id, quantity) values
  ('00000000-0000-0000-0000-0000000001a3', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000f002', 5);
update public.budget_items set quantity = 12 where project_id = '00000000-0000-0000-0000-0000000001a3' and quantity = 10;
update public.budget_items set quantity = 1 where false;
insert into public.materials (id, organization_id, name, unit, cost) values ('m-test', '00000000-0000-0000-0000-00000000000a', 'Cemento', 'kg', 5);

select public.log_event('pantalla', '{"detalle":"budget","email":"x@x.com"}', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000001a3');
select public.log_event('activo', '{}', '00000000-0000-0000-0000-00000000000a');
select public.log_event('activo', '{}', '00000000-0000-0000-0000-00000000000a');
select public.log_event('obra_eliminada', '{}');                                              -- no se acepta del navegador
select public.log_event('pantalla', '{"detalle":"ajena"}', '00000000-0000-0000-0000-00000000000b'); -- empresa ajena: queda sin empresa
select public.log_event('pantalla', '[1,2]');
select public.report_problem('No puedo guardar el ítem', 'budget', 'Chrome', '390x844', 'abc', null, '00000000-0000-0000-0000-00000000000b');
select public.log_client_error('Falla en fila 12', 'error', 'stack');
select public.log_client_error('Falla en fila 99', 'error', 'stack');

select pg_temp.expect_denied('select * from public.app_events', 'leer app_events (común)');
select pg_temp.expect_denied($q$insert into public.app_events (user_id, event) values (auth.uid(), 'x')$q$, 'insertar app_events (común)');
select pg_temp.expect_denied('select * from public.problem_reports', 'leer problem_reports (común)');
select pg_temp.expect_denied('select * from public.admin_actions', 'leer admin_actions (común)');
select pg_temp.expect_denied('truncate public.app_events', 'truncar app_events (común)');
select pg_temp.expect_denied($q$select public._log_app_event('x', null, null, 1, '{}')$q$, '_log_app_event (común)');
select pg_temp.expect_denied('select public.admin_pending()', 'admin_pending (común)');
select pg_temp.expect_denied('select public.admin_usage()', 'admin_usage (común)');
select pg_temp.expect_denied('select * from public.admin_activity()', 'admin_activity (común)');
select pg_temp.expect_denied('select * from public.admin_list_projects()', 'admin_list_projects (común)');
select pg_temp.expect_denied($q$select public.admin_open_project('00000000-0000-0000-0000-0000000001a3')$q$, 'admin_open_project (común)');
select pg_temp.expect_denied('select * from public.admin_list_problems()', 'admin_list_problems (común)');
select pg_temp.expect_denied('select * from public.admin_list_errors()', 'admin_list_errors (común)');
select pg_temp.expect_denied('select public.admin_traffic()', 'admin_traffic (común)');
select pg_temp.expect_denied('select * from public.admin_list_actions()', 'admin_list_actions (común)');
select pg_temp.expect_denied($q$select public.admin_extend_trial('00000000-0000-0000-0000-00000000000a', 30, 'porque sí')$q$, 'admin_extend_trial (común)');
select pg_temp.expect_denied($q$select public.admin_add_note('00000000-0000-0000-0000-00000000000a', 'x')$q$, 'admin_add_note (común)');
select pg_temp.expect_denied($q$select public.admin_review_project('00000000-0000-0000-0000-0000000001a3', 'ok')$q$, 'admin_review_project (común)');
select pg_temp.expect_denied($q$select public.admin_set_problem(gen_random_uuid(), 'resuelto')$q$, 'admin_set_problem (común)');
select pg_temp.expect_denied($q$select public.admin_set_error('x', 'corregido')$q$, 'admin_set_error (común)');
reset role;

-- 2) Anónimo: solo log_visit
set role anon;
set request.jwt.claim.sub = '';
set request.headers = '{"x-forwarded-for":"1.2.3.4","user-agent":"UA"}';
select public.log_visit('inicio', 'instagram.com', 'instagram', 'social', 'lanzamiento', true);
select public.log_visit('registro', null, 'instagram', 'social', 'lanzamiento', true);
select public.log_visit('cualquiera');
select pg_temp.expect_denied('select * from public.site_visits', 'leer site_visits (anon)');
select pg_temp.expect_denied($q$select public.log_event('pantalla')$q$, 'log_event (anon)');
select pg_temp.expect_denied($q$select public.report_problem('hola hola')$q$, 'report_problem (anon)');
select pg_temp.expect_denied('select public.admin_usage()', 'admin_usage (anon)');
reset role;

-- 3) Cuenta nueva: el origen se guarda una sola vez
update auth.users set created_at = now() where id = '00000000-0000-0000-0000-0000000000c2';
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select public.log_event('origen', '{"utm_source":"instagram","utm_medium":"social","utm_campaign":"lanzamiento"}');
select public.log_event('origen', '{"utm_source":"otro"}');
reset role;

do $$ begin
  perform pg_temp.igual((select n from public.app_events where event = 'items_agregados' and project_id = '00000000-0000-0000-0000-0000000001a3'), 3, 'ítems agrupados');
  perform pg_temp.igual((select n from public.app_events where event = 'items_modificados'), 1, 'ítems modificados');
  perform pg_temp.igual((select n from public.app_events where event = 'activo'), 10, 'minutos activos');
  perform pg_temp.igual((select count(*)::int from public.app_events where event = 'materiales_agregados'), 1, 'materiales');
  perform pg_temp.igual((select count(*)::int from public.app_events where event = 'obra_eliminada'), 0, 'hecho falso');
  perform pg_temp.igual((select count(*)::int from public.app_events where event = 'origen'), 1, 'origen único');
  perform pg_temp.igual((select count(*)::int from public.app_events where organization_id = '00000000-0000-0000-0000-00000000000b'), 0, 'empresa ajena');
  perform pg_temp.igual((select props from public.app_events where event = 'pantalla' and project_id is not null), '{"detalle":"budget"}'::jsonb, 'props filtradas');
  perform pg_temp.igual((select organization_id from public.problem_reports), null::uuid, 'problema con empresa ajena');
  perform pg_temp.igual((select total from public.app_error_groups), 2, 'errores agrupados');
  perform pg_temp.igual((select count(*)::int from public.site_visits), 2, 'visitas');
  perform pg_temp.igual((select count(distinct visitor)::int from public.site_visits), 1, 'mismo visitante');
  if exists (select 1 from public.site_visits v where v::text like '%1.2.3.4%') then raise exception 'FALLA: quedó la IP'; end if;
end $$;

-- 4) master_admin: no se registra su uso, lee y actúa
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select public.log_event('pantalla', '{"detalle":"dashboard"}');
do $$
declare
  u jsonb := public.admin_usage(30);
  t jsonb := public.admin_traffic(30);
  o jsonb := public.admin_open_project('00000000-0000-0000-0000-0000000001a3');
  p record;
  antes timestamptz;
  v_fp text;
begin
  perform pg_temp.igual((u->>'activos')::int, 2, 'activos');
  perform pg_temp.igual((u->>'minutos')::int, 10, 'minutos');
  perform pg_temp.igual(jsonb_array_length(u->'por_dia'), 30, 'días');
  perform pg_temp.igual((t->>'visitantes')::int, 1, 'visitantes');
  perform pg_temp.igual((t->'campanias'->0->>'altas')::int, 1, 'altas por campaña');
  perform pg_temp.igual(jsonb_array_length(o->'items'), 3, 'ítems de la obra');
  perform pg_temp.igual(jsonb_array_length(o->'tasks'), 2, 'tareas de la obra');

  select * into p from public.admin_list_projects() where project_id = '00000000-0000-0000-0000-0000000001a3';
  perform pg_temp.igual(p.items, 3, 'items');
  perform pg_temp.igual(p.sin_cantidad, 1, 'sin cantidad');
  perform pg_temp.igual(p.sin_precio, 1, 'sin precio');
  perform pg_temp.igual(p.repetidos, 1, 'repetidos');

  perform public.admin_review_project('00000000-0000-0000-0000-0000000001a3', 'revisar', 'Falta precio');
  select * into p from public.admin_list_projects() where project_id = '00000000-0000-0000-0000-0000000001a3';
  perform pg_temp.igual(p.review_status, 'revisar', 'revisión');

  perform public.admin_extend_trial('00000000-0000-0000-0000-00000000000a', 30, 'Cortesía');
  if not exists (select 1 from public.admin_list_organizations() x where x.organization_id = '00000000-0000-0000-0000-00000000000a'
                 and not x.trial_vencido and x.trial_ends_at > now() + interval '29 days') then
    raise exception 'FALLA extender prueba';
  end if;
  perform public.admin_add_note('00000000-0000-0000-0000-00000000000a', 'Llamar el lunes');
  perform pg_temp.igual((select count(*)::int from public.admin_list_actions('00000000-0000-0000-0000-00000000000a')), 2, 'acciones de la cuenta');
  perform pg_temp.igual((select count(*)::int from public.admin_list_actions() a where a.action = 'ver_obra'), 1, 'apertura registrada');

  perform public.admin_set_problem((select id from public.admin_list_problems() limit 1), 'resuelto', 'ok');
  select fingerprint into v_fp from public.admin_list_errors();
  perform public.admin_set_error(v_fp, 'corregido');
  perform pg_temp.igual((public.admin_pending()->>'errores')::int, 0, 'errores pendientes');
  perform pg_temp.igual((select count(*)::int from public.admin_activity(p_event => 'pantalla')), 3, 'pantallas (sin el admin)');
end $$;
reset role;

-- 5) Un error corregido que vuelve se reabre
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
select public.log_client_error('Falla en fila 7');
reset role;
do $$ begin
  perform pg_temp.igual((select status || reappeared::text from public.app_error_groups), 'nuevotrue', 'reapertura');
end $$;

-- 6) Si el registro falla, el guardado del usuario sigue
alter table public.app_events rename to app_events_x;
set role authenticated;
insert into public.budget_items (project_id, organization_id, task_id, quantity)
  values ('00000000-0000-0000-0000-0000000001a3', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000f001', 1);
reset role;
alter table public.app_events_x rename to app_events;
do $$ begin
  perform pg_temp.igual((select count(*)::int from public.budget_items where project_id = '00000000-0000-0000-0000-0000000001a3'), 4, 'guardado con registro caído');
end $$;

-- 7) El rollback deja la base como estaba
begin;
\i ../../rollback/20270101100000_revertir_admin_panel_uso_revision.sql
do $$ begin
  if to_regclass('public.app_events') is not null or exists (select 1 from pg_trigger where tgname like 'trg\_log\_%') then
    raise exception 'FALLA rollback';
  end if;
end $$;
rollback;

select 'OK 30_uso_revision';
