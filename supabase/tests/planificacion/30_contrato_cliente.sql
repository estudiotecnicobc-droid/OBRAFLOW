-- Contrato cliente ↔ base: el plan y la línea base que arma la app (services/__tests__/planContract.test.ts
-- genera fixtures/contrato_cliente.json) pasan por las funciones reales: losa desdoblada con curado,
-- revoque por sectores, seguro fuera del plan e inspección final como hito.
\set ON_ERROR_STOP 1
set client_min_messages = warning;
\set payload `cat fixtures/contrato_cliente.json`

insert into public.projects (id, organization_id, name, start_date) values
  ('00000000-0000-0000-0000-0000000002c2', '00000000-0000-0000-0000-00000000000a', 'Casa contrato', public.obra_hoy() - 30);
insert into public.budget_items (id, project_id, organization_id, task_id, quantity) values
  ('00000000-0000-0000-0000-0000000009c1', '00000000-0000-0000-0000-0000000002c2', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000007a1', 10),
  ('00000000-0000-0000-0000-0000000009c2', '00000000-0000-0000-0000-0000000002c2', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000007a2', 300),
  ('00000000-0000-0000-0000-0000000009c3', '00000000-0000-0000-0000-0000000002c2', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000007a3', 1);

create function pg_temp.check(p_ok boolean, p_label text) returns void language plpgsql as $$
begin
  if p_ok is not true then raise exception 'FALLA: %', p_label; end if;
  raise notice 'ok: %', p_label;
end $$;

create temp table contrato as select :'payload'::jsonb as j;
grant select on contrato to authenticated;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';

select pg_temp.check(public.save_project_plan(
    (select (j->>'project_id')::uuid from contrato), null,
    (select j->'plan'->'p_tasks' from contrato), (select j->'plan'->'p_allocations' from contrato),
    (select j->'plan'->'p_dependencies' from contrato), (select j->'plan'->'p_exclusions' from contrato)) = 1,
  'el plan de la app se guarda (revisión 1)');

select pg_temp.check((select count(*) = 8 from public.project_tasks where project_id = '00000000-0000-0000-0000-0000000002c2'),
  'ocho tareas: cinco de la losa, dos sectores del revoque y el hito');
select pg_temp.check((select round(sum(cost_weight), 4) = 100 from public.project_task_allocations
                      where budget_item_id = '00000000-0000-0000-0000-0000000009c1'), 'la losa suma 100 % entre sus partes');
select pg_temp.check((select sum(allocated_quantity) = 300 from public.project_task_allocations
                      where budget_item_id = '00000000-0000-0000-0000-0000000009c2'), 'los sectores del revoque suman los 300 m²');

select public.create_project_baseline_from_plan(
    (select (j->>'project_id')::uuid from contrato), 'Contrato', 'scheduleEngine@2026-12+tareas', 1,
    '{"workingDays":[1,2,3,4,5]}', (select j->'baseline_items' from contrato), (select j->'baseline_tasks' from contrato)) as lb \gset

select pg_temp.check((select total_cost = 1680000 and plan_revision = 1 from public.project_baselines where id = :'lb'),
  'línea base desde el plan con el costo total del presupuesto');
select pg_temp.check((select count(*) = 8 from public.project_baseline_tasks where baseline_id = :'lb'), 'la foto guarda las ocho tareas');
select pg_temp.check((select schedule_status = 'excluded' and start_date is null from public.project_baseline_items
                      where baseline_id = :'lb' and source_budget_item_id = '00000000-0000-0000-0000-0000000009c3'),
  'el seguro queda en la foto sin fechas');
select pg_temp.check((select b.start_date = (select min((t->>'start_date')::date) from contrato, jsonb_array_elements(j->'baseline_tasks') t)
                      from public.project_baseline_items b
                      where b.baseline_id = :'lb' and b.source_budget_item_id = '00000000-0000-0000-0000-0000000009c1'),
  'la losa empieza con su primera parte');

select public.record_task_progress((select (j->>'first_task_id')::uuid from contrato), public.obra_hoy(), 'percent', 100) as r \gset
select pg_temp.check((:'r'::jsonb->>'items_synced')::int = 1, 'el encofrado al 100 % actualiza la losa');
select pg_temp.check((select progress = 25 from public.budget_items where id = '00000000-0000-0000-0000-0000000009c1'),
  'la losa queda en 25 %, el peso del encofrado');

reset role;
