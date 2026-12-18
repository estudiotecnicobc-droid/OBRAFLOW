-- Capa de tareas: plan con revisión, desdoble y agrupación, esperas e hitos, exclusiones,
-- línea base desde el plan, avance por tarea derivado al ítem, permisos, aislamiento e inmutabilidad.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- Empresas X e Y y sus miembros vienen de 10_planificacion.sql (c1 dueño, e1 editor, f1 lector en X; c2 dueño en Y).
insert into public.projects (id, organization_id, name, start_date) values
  ('00000000-0000-0000-0000-0000000002a2', '00000000-0000-0000-0000-00000000000a', 'Casa X', public.obra_hoy() - 60),
  ('00000000-0000-0000-0000-0000000002b2', '00000000-0000-0000-0000-00000000000b', 'Casa Y', public.obra_hoy() - 60);
-- Ítems de X: losa 10 m³, revoque 300 m², seguro 1 gl. Ítem de Y: 5 m².
insert into public.budget_items (id, project_id, organization_id, task_id, quantity) values
  ('00000000-0000-0000-0000-0000000009a1', '00000000-0000-0000-0000-0000000002a2', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000007a1', 10),
  ('00000000-0000-0000-0000-0000000009a2', '00000000-0000-0000-0000-0000000002a2', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000007a2', 300),
  ('00000000-0000-0000-0000-0000000009a3', '00000000-0000-0000-0000-0000000002a2', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000007a3', 1),
  ('00000000-0000-0000-0000-0000000009b1', '00000000-0000-0000-0000-0000000002b2', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000007a1', 5);

create function pg_temp.expect_error(p_sql text, p_label text, p_state text default null) returns void language plpgsql as $$
declare v_state text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate;
    if p_state is not null and v_state <> p_state then
      raise exception 'FALLA: % falló con % y se esperaba %', p_label, v_state, p_state;
    end if;
    raise notice 'ok: % rechazado (%)', p_label, v_state;
    return;
  end;
  raise exception 'FALLA: % debía rechazarse y se ejecutó', p_label;
end $$;
create function pg_temp.check(p_ok boolean, p_label text) returns void language plpgsql as $$
begin
  if p_ok is not true then raise exception 'FALLA: %', p_label; end if;
end $$;
create function pg_temp.u(p text) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || p)::uuid $$;

-- Plan 1:1: una tarea por ítem, el seguro fuera del plan.
create function pg_temp.plan_1a1_tasks() returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('id', pg_temp.u('00000000aa01'), 'name', 'Losa', 'rubro', '05 ESTRUCTURA', 'work_quantity', 10, 'work_unit', 'm3', 'daily_yield', 2),
    jsonb_build_object('id', pg_temp.u('00000000aa02'), 'name', 'Revoque', 'rubro', '08 REVOQUES', 'work_quantity', 300, 'work_unit', 'm2', 'daily_yield', 20))
$$;
create function pg_temp.plan_1a1_alloc() returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('task_id', pg_temp.u('00000000aa01'), 'budget_item_id', pg_temp.u('0000000009a1'), 'cost_weight', 100),
    jsonb_build_object('task_id', pg_temp.u('00000000aa02'), 'budget_item_id', pg_temp.u('0000000009a2'), 'cost_weight', 100))
$$;
create function pg_temp.dep(p_from text, p_to text, p_type text default 'FC', p_lag int default 0) returns jsonb language sql as $$
  select jsonb_build_object('predecessor_id', pg_temp.u(p_from), 'successor_id', pg_temp.u(p_to), 'link_type', p_type, 'lag_days', p_lag)
$$;
create function pg_temp.excl_seguro() returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('budget_item_id', pg_temp.u('0000000009a3'), 'reason', 'Seguro de obra'))
$$;

-- Plan desdoblado: losa en encofrado / armadura / hormigonado / curado (espera) / desencofrado,
-- revoque por planta (120 + 180 m²) e inspección (hito).
create function pg_temp.plan_split_tasks() returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('id', pg_temp.u('00000000aa11'), 'name', 'Encofrado', 'sort_order', 1, 'work_quantity', 40, 'work_unit', 'm2', 'daily_yield', 10),
    jsonb_build_object('id', pg_temp.u('00000000aa12'), 'name', 'Armadura', 'sort_order', 2, 'work_quantity', 800, 'work_unit', 'kg', 'daily_yield', 200),
    jsonb_build_object('id', pg_temp.u('00000000aa13'), 'name', 'Hormigonado', 'sort_order', 3, 'work_quantity', 10, 'work_unit', 'm3', 'daily_yield', 10),
    jsonb_build_object('id', pg_temp.u('00000000aa14'), 'name', 'Curado', 'kind', 'wait', 'sort_order', 4, 'duration_mode', 'manual', 'duration_days', 7, 'calendar', 'calendar'),
    jsonb_build_object('id', pg_temp.u('00000000aa15'), 'name', 'Desencofrado', 'sort_order', 5, 'duration_mode', 'manual', 'duration_days', 2),
    jsonb_build_object('id', pg_temp.u('00000000aa16'), 'name', 'Inspección de losa', 'kind', 'milestone', 'sort_order', 6, 'duration_mode', 'manual', 'duration_days', 0),
    jsonb_build_object('id', pg_temp.u('00000000aa21'), 'name', 'Revoque', 'sector', 'PB', 'sort_order', 7, 'work_quantity', 120, 'work_unit', 'm2', 'daily_yield', 20),
    jsonb_build_object('id', pg_temp.u('00000000aa22'), 'name', 'Revoque', 'sector', 'Planta alta', 'sort_order', 8, 'work_quantity', 180, 'work_unit', 'm2', 'daily_yield', 20))
$$;
create function pg_temp.plan_split_alloc(p_hormigon numeric default 45) returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('task_id', pg_temp.u('00000000aa11'), 'budget_item_id', pg_temp.u('0000000009a1'), 'cost_weight', 25),
    jsonb_build_object('task_id', pg_temp.u('00000000aa12'), 'budget_item_id', pg_temp.u('0000000009a1'), 'cost_weight', 25),
    jsonb_build_object('task_id', pg_temp.u('00000000aa13'), 'budget_item_id', pg_temp.u('0000000009a1'), 'cost_weight', p_hormigon),
    jsonb_build_object('task_id', pg_temp.u('00000000aa15'), 'budget_item_id', pg_temp.u('0000000009a1'), 'cost_weight', 5),
    jsonb_build_object('task_id', pg_temp.u('00000000aa21'), 'budget_item_id', pg_temp.u('0000000009a2'), 'cost_weight', 40, 'allocated_quantity', 120),
    jsonb_build_object('task_id', pg_temp.u('00000000aa22'), 'budget_item_id', pg_temp.u('0000000009a2'), 'cost_weight', 60, 'allocated_quantity', 180))
$$;
create function pg_temp.plan_split_deps() returns jsonb language sql as $$
  select jsonb_build_array(pg_temp.dep('00000000aa11', '00000000aa12'), pg_temp.dep('00000000aa12', '00000000aa13'),
    pg_temp.dep('00000000aa13', '00000000aa14'), pg_temp.dep('00000000aa14', '00000000aa15'),
    pg_temp.dep('00000000aa15', '00000000aa16'), pg_temp.dep('00000000aa16', '00000000aa21'),
    pg_temp.dep('00000000aa21', '00000000aa22', 'CC', 3))
$$;
-- Fechas que calcularía el motor para el plan desdoblado.
create function pg_temp.split_dates() returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('task_id', pg_temp.u(t), 'start_date', public.obra_hoy() - s, 'end_date', public.obra_hoy() - e, 'duration_days', d))
  from (values ('00000000aa11', 50, 47, 4), ('00000000aa12', 46, 43, 4), ('00000000aa13', 42, 42, 1),
               ('00000000aa14', 41, 35, 7), ('00000000aa15', 34, 33, 2), ('00000000aa16', 32, 32, 0),
               ('00000000aa21', 31, 25, 6), ('00000000aa22', 28, 20, 9)) v(t, s, e, d)
$$;
-- Ítems con sus importes: losa 10 × 50.000 = 500.000; revoque 300 × 2.000 = 600.000; seguro 1 × 80.000.
create function pg_temp.items() returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('budget_item_id', pg_temp.u('0000000009a1'), 'description', 'Losa H°A°', 'unit', 'm3', 'quantity', 10, 'unit_cost', 50000, 'total_cost', 500000),
    jsonb_build_object('budget_item_id', pg_temp.u('0000000009a2'), 'description', 'Revoque', 'unit', 'm2', 'quantity', 300, 'unit_cost', 2000, 'total_cost', 600000),
    jsonb_build_object('budget_item_id', pg_temp.u('0000000009a3'), 'description', 'Seguro', 'unit', 'gl', 'quantity', 1, 'unit_cost', 80000, 'total_cost', 80000))
$$;
grant execute on all functions in schema pg_temp to authenticated;

-- ── 1. Guardar el plan: permisos, aislamiento y revisión ───────────────────
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.expect_error($$select public.save_project_plan('00000000-0000-0000-0000-0000000002a2', null, pg_temp.plan_1a1_tasks(), pg_temp.plan_1a1_alloc(), '[]', pg_temp.excl_seguro())$$, 'plan en obra ajena', '42501');
-- Y arma su propio plan, con una tarea que después X intenta apropiarse.
select pg_temp.check(public.save_project_plan('00000000-0000-0000-0000-0000000002b2', null,
  jsonb_build_array(jsonb_build_object('id', pg_temp.u('00000000bb01'), 'name', 'Tarea Y', 'duration_mode', 'manual', 'duration_days', 3)),
  jsonb_build_array(jsonb_build_object('task_id', pg_temp.u('00000000bb01'), 'budget_item_id', pg_temp.u('0000000009b1'), 'cost_weight', 100)),
  '[]', '[]') = 1, 'Y guarda su plan');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select pg_temp.expect_error($$select public.save_project_plan('00000000-0000-0000-0000-0000000002a2', null, pg_temp.plan_1a1_tasks(), pg_temp.plan_1a1_alloc(), '[]', pg_temp.excl_seguro())$$, 'plan con rol lector', '42501');

set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.check(public.save_project_plan('00000000-0000-0000-0000-0000000002a2', null, pg_temp.plan_1a1_tasks(), pg_temp.plan_1a1_alloc(),
  jsonb_build_array(pg_temp.dep('00000000aa01', '00000000aa02')), pg_temp.excl_seguro()) = 1, 'plan 1:1 guardado (revisión 1)');
select pg_temp.expect_error($$select public.save_project_plan('00000000-0000-0000-0000-0000000002a2', null, pg_temp.plan_1a1_tasks(), pg_temp.plan_1a1_alloc(), '[]', pg_temp.excl_seguro())$$, 'segunda edición sobre una versión vieja', '40001');
select pg_temp.expect_error($$select public.save_project_plan('00000000-0000-0000-0000-0000000002a2', 0, pg_temp.plan_1a1_tasks(), pg_temp.plan_1a1_alloc(), '[]', pg_temp.excl_seguro())$$, 'revisión equivocada', '40001');
select pg_temp.expect_error($$insert into public.project_tasks (id, organization_id, project_id, name, sort_order, duration_mode, duration_days) values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000002a2', 'x', 1, 'manual', 1)$$, 'insert directo en project_tasks', '42501');
select pg_temp.expect_error($$update public.project_task_allocations set cost_weight = 50$$, 'update directo de asignaciones', '42501');
select pg_temp.check((select count(*) = 2 from public.project_tasks where project_id = '00000000-0000-0000-0000-0000000002a2'), 'X ve sus tareas');
select pg_temp.check((select count(*) = 0 from public.project_tasks where project_id = '00000000-0000-0000-0000-0000000002b2'), 'X no ve tareas de Y');

set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.check((select count(*) = 0 from public.project_tasks where project_id = '00000000-0000-0000-0000-0000000002a2')
                     and (select count(*) = 0 from public.project_task_allocations where project_id = '00000000-0000-0000-0000-0000000002a2')
                     and (select count(*) = 0 from public.project_plan_exclusions)
                     and (select count(*) = 0 from public.project_task_dependencies where project_id = '00000000-0000-0000-0000-0000000002a2'),
                     'Y no ve el plan de X');

-- ── 2. Desdoblar y validar el plan ─────────────────────────────────────────
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.expect_error($$select public.save_project_plan('00000000-0000-0000-0000-0000000002a2', 1, pg_temp.plan_split_tasks(), pg_temp.plan_split_alloc(40), pg_temp.plan_split_deps(), pg_temp.excl_seguro())$$, 'pesos de la losa suman 95 %', '22023');
select pg_temp.expect_error($$select public.save_project_plan('00000000-0000-0000-0000-0000000002a2', 1, pg_temp.plan_split_tasks(),
  pg_temp.plan_split_alloc() || jsonb_build_array(jsonb_build_object('task_id', pg_temp.u('00000000aa14'), 'budget_item_id', pg_temp.u('0000000009a3'), 'cost_weight', 100)),
  pg_temp.plan_split_deps(), '[]')$$, 'espera con costo', '22023');
select pg_temp.expect_error($$select public.save_project_plan('00000000-0000-0000-0000-0000000002a2', 1, pg_temp.plan_split_tasks(),
  pg_temp.plan_split_alloc() || jsonb_build_array(jsonb_build_object('task_id', pg_temp.u('00000000aa11'), 'budget_item_id', pg_temp.u('0000000009b1'), 'cost_weight', 100)),
  pg_temp.plan_split_deps(), pg_temp.excl_seguro())$$, 'asignar un ítem de otra obra', '42501');
select pg_temp.expect_error($$select public.save_project_plan('00000000-0000-0000-0000-0000000002a2', 1, pg_temp.plan_split_tasks(), pg_temp.plan_split_alloc(), pg_temp.plan_split_deps(),
  jsonb_build_array(jsonb_build_object('budget_item_id', pg_temp.u('0000000009a1'))))$$, 'ítem excluido y asignado', '22023');
select pg_temp.expect_error($$select public.save_project_plan('00000000-0000-0000-0000-0000000002a2', 1, pg_temp.plan_split_tasks(), pg_temp.plan_split_alloc(),
  pg_temp.plan_split_deps() || jsonb_build_array(pg_temp.dep('00000000aa22', '00000000aa11')), pg_temp.excl_seguro())$$, 'vínculos en ciclo', '22023');
select pg_temp.expect_error($$select public.save_project_plan('00000000-0000-0000-0000-0000000002a2', 1,
  pg_temp.plan_split_tasks() || jsonb_build_array(jsonb_build_object('id', pg_temp.u('00000000aa99'), 'name', 'Hito largo', 'kind', 'milestone', 'duration_mode', 'manual', 'duration_days', 3)),
  pg_temp.plan_split_alloc(), pg_temp.plan_split_deps(), pg_temp.excl_seguro())$$, 'hito con duración', '23514');
select pg_temp.expect_error($$select public.save_project_plan('00000000-0000-0000-0000-0000000002a2', 1,
  pg_temp.plan_split_tasks() || jsonb_build_array(jsonb_build_object('id', pg_temp.u('00000000bb01'), 'name', 'Robada', 'duration_mode', 'manual', 'duration_days', 1)),
  pg_temp.plan_split_alloc(), pg_temp.plan_split_deps(), pg_temp.excl_seguro())$$, 'tarea de otra obra', '42501');
select pg_temp.check((select revision = 1 from public.project_plans where project_id = '00000000-0000-0000-0000-0000000002a2'), 'los rechazos no cambian la revisión');

-- Versión sin la exclusión del seguro: queda pendiente de planificar.
select pg_temp.check(public.save_project_plan('00000000-0000-0000-0000-0000000002a2', 1, pg_temp.plan_split_tasks(), pg_temp.plan_split_alloc(), pg_temp.plan_split_deps(), '[]') = 2, 'plan desdoblado (revisión 2)');
select pg_temp.check((select count(*) = 8 from public.project_tasks where project_id = '00000000-0000-0000-0000-0000000002a2'), 'ocho tareas; las del 1:1 se reemplazaron');
select pg_temp.check((select sum(cost_weight) = 100 from public.project_task_allocations where budget_item_id = '00000000-0000-0000-0000-0000000009a1'), 'losa repartida al 100 %');
reset role;
select pg_temp.check((select revision = 1 from public.project_plans where project_id = '00000000-0000-0000-0000-0000000002b2')
                     and (select count(*) = 1 from public.project_tasks where project_id = '00000000-0000-0000-0000-0000000002b2'), 'el plan de Y sigue intacto');

-- ── 3. Línea base desde el plan ────────────────────────────────────────────
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.expect_error($$select public.create_project_baseline('00000000-0000-0000-0000-0000000002a2', 'LB', 'v1', '{}', '[]',
  (select jsonb_agg(i || jsonb_build_object('start_date', public.obra_hoy() - 10, 'end_date', public.obra_hoy(), 'duration_days', 8)) from jsonb_array_elements(pg_temp.items()) i))$$,
  'línea base por ítem en obra con plan', '22023');
select pg_temp.expect_error($$select public.create_project_baseline_from_plan('00000000-0000-0000-0000-0000000002a2', 'LB', 'v2', 2, '{}', pg_temp.items(), pg_temp.split_dates())$$, 'línea base con un ítem sin planificar', '22023');
select pg_temp.check(public.save_project_plan('00000000-0000-0000-0000-0000000002a2', 2, pg_temp.plan_split_tasks(), pg_temp.plan_split_alloc(), pg_temp.plan_split_deps(), pg_temp.excl_seguro()) = 3, 'seguro fuera del plan (revisión 3)');
select pg_temp.expect_error($$select public.create_project_baseline_from_plan('00000000-0000-0000-0000-0000000002a2', 'LB', 'v2', 2, '{}', pg_temp.items(), pg_temp.split_dates())$$, 'línea base sobre revisión vieja', '40001');
select pg_temp.expect_error($$select public.create_project_baseline_from_plan('00000000-0000-0000-0000-0000000002a2', 'LB', 'v2', 3, '{}', pg_temp.items(), pg_temp.split_dates() - 0)$$, 'línea base sin todas las tareas', '40001');
select pg_temp.expect_error($$select public.create_project_baseline_from_plan('00000000-0000-0000-0000-0000000002a2', 'LB', 'v2', 3, '{}', pg_temp.items() - 2, pg_temp.split_dates())$$, 'línea base sin todos los ítems', '40001');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.expect_error($$select public.create_project_baseline_from_plan('00000000-0000-0000-0000-0000000002a2', 'LB', 'v2', 3, '{}', pg_temp.items(), pg_temp.split_dates())$$, 'línea base de obra ajena', '42501');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select public.create_project_baseline_from_plan('00000000-0000-0000-0000-0000000002a2', 'Contrato', 'scheduleEngine@2', 3,
  '{"workingDays":[1,2,3,4,5]}', pg_temp.items(), pg_temp.split_dates()) as lb \gset
select pg_temp.check((select number = 1 and plan_revision = 3 and total_cost = 1180000 and schedule_start = public.obra_hoy() - 50 and schedule_end = public.obra_hoy() - 20
                        and jsonb_array_length(dependencies_snapshot) = 7
                      from public.project_baselines where id = :'lb'), 'encabezado: total con el seguro, fechas de las tareas, vínculos');
select pg_temp.check((select count(*) = 8 from public.project_baseline_tasks where baseline_id = :'lb'), 'ocho tareas en la foto');
select pg_temp.check((select bool_and(abs(w - 100) < 0.0001) from (select sum(cost_weight) w from public.project_baseline_allocations
                      where baseline_id = :'lb' group by source_budget_item_id) x), 'costo de cada ítem repartido una sola vez');
select pg_temp.check((select start_date = public.obra_hoy() - 50 and end_date = public.obra_hoy() - 33 and schedule_status = 'planned'
                      from public.project_baseline_items where baseline_id = :'lb' and source_budget_item_id = '00000000-0000-0000-0000-0000000009a1'),
                     'fechas de la losa = de encofrado a desencofrado');
select pg_temp.check((select start_date is null and schedule_status = 'excluded' and total_cost = 80000
                      from public.project_baseline_items where baseline_id = :'lb' and source_budget_item_id = '00000000-0000-0000-0000-0000000009a3'),
                     'seguro en la foto, sin fechas');
select pg_temp.check((select kind = 'milestone' and duration_days = 0 from public.project_baseline_tasks
                      where baseline_id = :'lb' and source_task_id = '00000000-0000-0000-0000-00000000aa16'), 'hito en la foto');
reset role;
select pg_temp.expect_error($$update public.project_baseline_tasks set duration_days = 1 where baseline_id = '$$ || :'lb' || $$'$$, 'modificar tarea de línea base', '42501');
select pg_temp.expect_error($$delete from public.project_baseline_allocations where baseline_id = '$$ || :'lb' || $$'$$, 'borrar asignación de línea base', '42501');

-- ── 4. Avance por tarea, derivado al ítem ──────────────────────────────────
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
-- Encofrado 100 % y armadura 100 %: la losa queda en 25 + 25 = 50 %.
select public.record_task_progress('00000000-0000-0000-0000-00000000aa11', public.obra_hoy() - 47, 'percent', 100) ->> 'entry_id' as enc \gset
select public.record_task_progress('00000000-0000-0000-0000-00000000aa12', public.obra_hoy() - 43, 'percent', 100);
select pg_temp.check((select progress = 50 from public.budget_items where id = '00000000-0000-0000-0000-0000000009a1'), 'losa al 50 % por sus tareas');
-- Hormigonado por cantidad: 5 de 10 m³ = 50 % → 50 + 45 × 0,5 = 72,5 %.
select pg_temp.check((public.record_task_progress('00000000-0000-0000-0000-00000000aa13', public.obra_hoy() - 42, 'quantity', 5) ->> 'cumulative_percent')::numeric = 50, 'hormigonado 50 % por cantidad');
select pg_temp.check((select progress = 72.5 from public.budget_items where id = '00000000-0000-0000-0000-0000000009a1'), 'losa al 72,5 %');
select pg_temp.check((select count(*) = 3 from public.progress_entries where budget_item_id = '00000000-0000-0000-0000-0000000009a1'), 'tres mediciones derivadas de la losa');
-- Revoque PB 50 % (40 % del ítem) → revoque al 20 %.
select public.record_task_progress('00000000-0000-0000-0000-00000000aa21', public.obra_hoy() - 25, 'quantity', 60);
select pg_temp.check((select progress = 20 from public.budget_items where id = '00000000-0000-0000-0000-0000000009a2'), 'revoque al 20 % por la PB');

select pg_temp.expect_error($$select public.record_task_progress('00000000-0000-0000-0000-00000000aa16', public.obra_hoy() - 32, 'percent', 50)$$, 'hito a medias', '22023');
select pg_temp.expect_error($$select public.record_task_progress('00000000-0000-0000-0000-00000000aa14', public.obra_hoy() - 30, 'quantity', 3)$$, 'espera por cantidad', '22023');
select pg_temp.expect_error($$select public.record_task_progress('00000000-0000-0000-0000-00000000aa11', public.obra_hoy() + 1, 'percent', 10)$$, 'fecha futura', '22023');
select public.record_task_progress('00000000-0000-0000-0000-00000000aa16', public.obra_hoy() - 32, 'percent', 100);

-- Corrección retroactiva: el encofrado estaba al 80 %. La losa se recalcula en esa fecha y en las posteriores.
select pg_temp.expect_error($$select public.record_task_progress('00000000-0000-0000-0000-00000000aa11', public.obra_hoy() - 47, 'percent', 80, null, '$$ || :'enc' || $$', '')$$, 'corrección sin motivo', '22023');
select public.record_task_progress('00000000-0000-0000-0000-00000000aa11', public.obra_hoy() - 47, 'percent', 80, null, :'enc', 'Medición mal tomada');
select pg_temp.check((select progress = 67.5 from public.budget_items where id = '00000000-0000-0000-0000-0000000009a1'), 'losa recalculada a 67,5 % tras la corrección');
select pg_temp.check((select cumulative_percent = 45 from public.progress_at('00000000-0000-0000-0000-0000000002a2', public.obra_hoy() - 43)
                      where budget_item_id = '00000000-0000-0000-0000-0000000009a1'), 'historia intermedia corregida (20 + 25 = 45 %)');

-- Sin sincronizar: la tarea avanza y el ítem queda como estaba (medición contractual aparte).
select public.record_task_progress('00000000-0000-0000-0000-00000000aa22', public.obra_hoy() - 20, 'percent', 10, null, null, null, false);
select pg_temp.check((select progress = 20 from public.budget_items where id = '00000000-0000-0000-0000-0000000009a2'), 'sin sincronizar, el ítem no cambia');

set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.expect_error($$select public.record_task_progress('00000000-0000-0000-0000-00000000aa21', public.obra_hoy() - 1, 'percent', 90)$$, 'avance en tarea ajena', '42501');
select pg_temp.check((select count(*) = 0 from public.task_progress_entries), 'Y no ve el avance por tarea de X');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select pg_temp.expect_error($$select public.record_task_progress('00000000-0000-0000-0000-00000000aa21', public.obra_hoy() - 1, 'percent', 90)$$, 'avance con rol lector', '42501');
reset role;
select pg_temp.expect_error($$update public.task_progress_entries set cumulative_percent = 1$$, 'modificar avance por tarea', '42501');

-- ── 5. Cambios del plan con avance cargado ─────────────────────────────────
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.expect_error($$select public.save_project_plan('00000000-0000-0000-0000-0000000002a2', 3,
  (select jsonb_agg(t) from jsonb_array_elements(pg_temp.plan_split_tasks()) t where t ->> 'name' <> 'Encofrado'),
  (select jsonb_agg(a) from jsonb_array_elements(pg_temp.plan_split_alloc()) a where a ->> 'task_id' <> '00000000-0000-0000-0000-00000000aa11'),
  '[]', pg_temp.excl_seguro())$$, 'quitar una tarea con avance', '22023');
-- Quitar el curado (sin avance) sí se puede; sus vínculos caen con él.
select pg_temp.check(public.save_project_plan('00000000-0000-0000-0000-0000000002a2', 3,
  (select jsonb_agg(t) from jsonb_array_elements(pg_temp.plan_split_tasks()) t where t ->> 'name' <> 'Curado'),
  pg_temp.plan_split_alloc(),
  (select jsonb_agg(d) from jsonb_array_elements(pg_temp.plan_split_deps()) d
   where d ->> 'successor_id' <> '00000000-0000-0000-0000-00000000aa14' and d ->> 'predecessor_id' <> '00000000-0000-0000-0000-00000000aa14'),
  pg_temp.excl_seguro()) = 4, 'quitar el curado (revisión 4)');
select pg_temp.check((select count(*) = 1 from public.project_baseline_tasks where baseline_id = :'lb' and source_task_id = '00000000-0000-0000-0000-00000000aa14'),
                     'la línea base conserva el curado');
reset role;

-- Borrar un ítem del presupuesto arrastra su exclusión o sus asignaciones.
delete from public.budget_items where id = '00000000-0000-0000-0000-0000000009a3';
select pg_temp.check((select count(*) = 0 from public.project_plan_exclusions where project_id = '00000000-0000-0000-0000-0000000002a2'), 'exclusión cae con el ítem');

-- Borrar la obra arrastra plan, avance y línea base.
delete from public.projects where id = '00000000-0000-0000-0000-0000000002a2';
select pg_temp.check((select count(*) = 0 from public.project_tasks where project_id = '00000000-0000-0000-0000-0000000002a2')
                     and (select count(*) = 0 from public.project_plans where project_id = '00000000-0000-0000-0000-0000000002a2')
                     and (select count(*) = 0 from public.task_progress_entries where project_id = '00000000-0000-0000-0000-0000000002a2')
                     and (select count(*) = 0 from public.project_baseline_tasks where baseline_id = :'lb'), 'cascada al borrar la obra');

select 'OK 20_capa_de_tareas' as resultado;
