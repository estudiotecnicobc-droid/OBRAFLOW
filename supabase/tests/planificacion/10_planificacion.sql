-- Línea base fija, registro de avance y certificados: permisos, aislamiento, inmutabilidad y cálculos.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- Empresa X: dueño c1, lector v1 (viewer). Empresa Y: dueño c2.
insert into public.organizations (id, name) values
  ('00000000-0000-0000-0000-00000000000a', 'Empresa X'),
  ('00000000-0000-0000-0000-00000000000b', 'Empresa Y');
insert into public.organization_members (organization_id, user_id, role) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000c1', 'owner'),
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e1', 'editor'),
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f1', 'viewer'),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000c2', 'owner');
insert into public.projects (id, organization_id, name, start_date) values
  ('00000000-0000-0000-0000-0000000001a1', '00000000-0000-0000-0000-00000000000a', 'Vivienda X', public.obra_hoy() - 60),
  ('00000000-0000-0000-0000-0000000001b1', '00000000-0000-0000-0000-00000000000b', 'Vivienda Y', public.obra_hoy() - 60);
insert into public.tasks (id, organization_id, name, unit, category) values
  ('00000000-0000-0000-0000-0000000007a1', '00000000-0000-0000-0000-00000000000a', 'Mampostería', 'm2', '06 MAMPOSTERÍA'),
  ('00000000-0000-0000-0000-0000000007a2', '00000000-0000-0000-0000-00000000000a', 'Revoque', 'm2', '08 REVOQUES'),
  ('00000000-0000-0000-0000-0000000007a3', '00000000-0000-0000-0000-00000000000a', 'Pintura', 'm2', '20 PINTURA');
-- Ítems: mampostería 100 m² a $1.000 = 100.000; revoque 200 m² a $500 = 100.000.
insert into public.budget_items (id, project_id, organization_id, task_id, quantity) values
  ('00000000-0000-0000-0000-0000000008a1', '00000000-0000-0000-0000-0000000001a1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000007a1', 100),
  ('00000000-0000-0000-0000-0000000008a2', '00000000-0000-0000-0000-0000000001a1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000007a2', 200),
  ('00000000-0000-0000-0000-0000000008b1', '00000000-0000-0000-0000-0000000001b1', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000007a1', 10);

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
create function pg_temp.items(p_qty1 numeric default 100) returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('budget_item_id', '00000000-0000-0000-0000-0000000008a1', 'task_id', '00000000-0000-0000-0000-0000000007a1',
      'rubro', '06 MAMPOSTERÍA', 'description', 'Mampostería', 'unit', 'm2', 'quantity', p_qty1, 'unit_cost', 1000,
      'total_cost', p_qty1 * 1000, 'start_date', public.obra_hoy() - 50, 'end_date', public.obra_hoy() - 31, 'duration_days', 14),
    jsonb_build_object('budget_item_id', '00000000-0000-0000-0000-0000000008a2', 'task_id', '00000000-0000-0000-0000-0000000007a2',
      'rubro', '08 REVOQUES', 'description', 'Revoque', 'unit', 'm2', 'quantity', 200, 'unit_cost', 500,
      'total_cost', 100000, 'start_date', public.obra_hoy() - 30, 'end_date', public.obra_hoy() - 10, 'duration_days', 15))
$$;
grant execute on all functions in schema pg_temp to authenticated;

-- ── 1. Línea base ──────────────────────────────────────────────────────────
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.expect_error($$select public.create_project_baseline('00000000-0000-0000-0000-0000000001a1', 'LB', 'v1', '{}', '[]', pg_temp.items())$$, 'línea base en obra ajena', '42501');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select pg_temp.expect_error($$select public.create_project_baseline('00000000-0000-0000-0000-0000000001a1', 'LB', 'v1', '{}', '[]', pg_temp.items())$$, 'línea base con rol lector', '42501');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.expect_error($$select public.create_project_baseline('00000000-0000-0000-0000-0000000001a1', 'LB', 'v1', '{}', '[]', pg_temp.items(90))$$, 'línea base con cantidad distinta del presupuesto', '40001');
select pg_temp.expect_error($$select public.create_project_baseline('00000000-0000-0000-0000-0000000001a1', 'LB', 'v1', '{}', '[]', pg_temp.items() - 1)$$, 'línea base sin todos los ítems', '40001');
select pg_temp.expect_error($$insert into public.project_baselines (organization_id, project_id, number, name, engine_version, total_cost, schedule_start, schedule_end, schedule_params) values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000001a1',9,'x','v1',0,public.obra_hoy(),public.obra_hoy(),'{}')$$, 'insert directo en project_baselines', '42501');

select public.create_project_baseline('00000000-0000-0000-0000-0000000001a1', 'Contrato', 'scheduleEngine@1', '{"workingDays":[1,2,3,4,5]}', '[{"from":"a1","to":"a2"}]', pg_temp.items()) as lb1 \gset
select pg_temp.check((select number = 1 and total_cost = 200000 and schedule_start = public.obra_hoy() - 50 and schedule_end = public.obra_hoy() - 10
                      from public.project_baselines where id = :'lb1'), 'encabezado de la línea base');
select pg_temp.check((select count(*) = 2 from public.project_baseline_items where baseline_id = :'lb1'), 'ítems de la línea base');

-- Empresa Y no ve nada de X.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.check((select count(*) = 0 from public.project_baselines), 'Y no ve líneas base de X');
select pg_temp.check((select count(*) = 0 from public.project_baseline_items), 'Y no ve ítems de línea base de X');
reset role;

-- Inmutable incluso para el superusuario.
select pg_temp.expect_error($$update public.project_baseline_items set unit_cost = 1 where baseline_id = '$$ || :'lb1' || $$'$$, 'modificar ítem de línea base', '42501');
select pg_temp.expect_error($$delete from public.project_baselines where id = '$$ || :'lb1' || $$'$$, 'borrar línea base', '42501');

-- ── 2. Registro de avance ──────────────────────────────────────────────────
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select pg_temp.expect_error($$select public.record_progress('00000000-0000-0000-0000-0000000008a1', public.obra_hoy(), 'percent', 10)$$, 'avance con rol lector', '42501');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.expect_error($$select public.record_progress('00000000-0000-0000-0000-0000000008a1', public.obra_hoy(), 'percent', 10)$$, 'avance en obra ajena', '42501');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.expect_error($$select public.record_progress('00000000-0000-0000-0000-0000000008a1', public.obra_hoy() + 5, 'percent', 10)$$, 'avance con fecha futura', '22023');
select pg_temp.expect_error($$select public.record_progress('00000000-0000-0000-0000-0000000008a1', public.obra_hoy(), 'percent', 120)$$, 'avance mayor a 100 %', '22023');
select pg_temp.expect_error($$insert into public.progress_entries (organization_id, project_id, budget_item_id, measured_on, method, cumulative_percent) values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-0000000001a1','00000000-0000-0000-0000-0000000008a1',public.obra_hoy(),'percent',50)$$, 'insert directo en progress_entries', '42501');

-- Mampostería: 30 % hace 40 días; 50 m² de 100 hace 35 días (→ 50 %).
select public.record_progress('00000000-0000-0000-0000-0000000008a1', public.obra_hoy() - 40, 'percent', 30);
select (public.record_progress('00000000-0000-0000-0000-0000000008a1', public.obra_hoy() - 35, 'quantity', 50, 'medición en obra')) ->> 'entry_id' as e2 \gset
select pg_temp.check((select progress = 50 from public.budget_items where id = '00000000-0000-0000-0000-0000000008a1'), 'caché = 50 %');
-- Carga retroactiva más vieja: no cambia el avance vigente.
select public.record_progress('00000000-0000-0000-0000-0000000008a1', public.obra_hoy() - 45, 'percent', 10);
select pg_temp.check((select progress = 50 from public.budget_items where id = '00000000-0000-0000-0000-0000000008a1'), 'retroactiva no pisa el vigente');
-- Revoque 25 % hace 20 días.
select public.record_progress('00000000-0000-0000-0000-0000000008a2', public.obra_hoy() - 20, 'percent', 25);

-- Y no ve el avance de X.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.check((select count(*) = 0 from public.progress_entries), 'Y no ve avance de X');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';

-- ── 3. Certificado 1: período hasta hace 30 días ───────────────────────────
-- Mampostería 50 % de 100.000 = 50.000; revoque sin medición a esa fecha = 0.
select public.issue_certificate('00000000-0000-0000-0000-0000000001a1', public.obra_hoy() - 60, public.obra_hoy() - 30,
  '11111111-1111-1111-1111-111111111111') as c1 \gset
select pg_temp.check((select number = 1 and cumulative_amount = 50000 and previous_amount = 0 and period_amount = 50000 and contract_total = 200000
                      from public.project_certificates where id = :'c1'), 'certificado 1: importes');
-- Reintento con la misma clave: mismo certificado.
select pg_temp.check(public.issue_certificate('00000000-0000-0000-0000-0000000001a1', public.obra_hoy() - 60, public.obra_hoy() - 30,
  '11111111-1111-1111-1111-111111111111') = :'c1', 'idempotencia');
select pg_temp.expect_error($$select public.issue_certificate('00000000-0000-0000-0000-0000000001a1', public.obra_hoy() - 40, public.obra_hoy() - 20, gen_random_uuid())$$, 'período superpuesto', '22023');

-- Corrección: la medición de 50 m² era 40 m² (40 %). No cambia el certificado 1.
select public.record_progress('00000000-0000-0000-0000-0000000008a1', public.obra_hoy() - 35, 'quantity', 40, null, :'e2', 'error de medición');
select pg_temp.check((select progress = 40 from public.budget_items where id = '00000000-0000-0000-0000-0000000008a1'), 'caché tras corrección = 40 %');
select pg_temp.expect_error($$select public.record_progress('00000000-0000-0000-0000-0000000008a1', public.obra_hoy() - 35, 'percent', 45, null, '$$ || :'e2' || $$', 'otra vez')$$, 'corregir dos veces la misma medición', '22023');
select pg_temp.check((select cumulative_amount = 50000 from public.project_certificates where id = :'c1'), 'certificado 1 no cambia');

-- Adicional: pintura agregada después de la línea base, con avance.
reset role;
insert into public.budget_items (id, project_id, organization_id, task_id, quantity) values
  ('00000000-0000-0000-0000-0000000008a3', '00000000-0000-0000-0000-0000000001a1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000007a3', 50);
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select public.record_progress('00000000-0000-0000-0000-0000000008a3', public.obra_hoy() - 5, 'percent', 100);
select pg_temp.expect_error($$select public.issue_certificate('00000000-0000-0000-0000-0000000001a1', public.obra_hoy() - 29, public.obra_hoy(), gen_random_uuid())$$, 'adicional sin precio', '22023');

-- Certificado 2: mampostería 40 % = 40.000 (−10.000 respecto del 1), revoque 25 % = 25.000, pintura 50 × 200 = 10.000.
select public.issue_certificate('00000000-0000-0000-0000-0000000001a1', public.obra_hoy() - 29, public.obra_hoy(),
  '22222222-2222-2222-2222-222222222222', '{"00000000-0000-0000-0000-0000000008a3": 200}') as c2 \gset
select pg_temp.check((select number = 2 and previous_amount = 50000 and cumulative_amount = 75000 and period_amount = 25000 and additional_total = 10000
                      from public.project_certificates where id = :'c2'), 'certificado 2: importes');
select pg_temp.check((select period_amount = -10000 and period_percent = -10 from public.project_certificate_items
                      where certificate_id = :'c2' and source_budget_item_id = '00000000-0000-0000-0000-0000000008a1'), 'ajuste negativo por corrección');
select pg_temp.check((select is_additional and cumulative_amount = 10000 from public.project_certificate_items
                      where certificate_id = :'c2' and source_budget_item_id = '00000000-0000-0000-0000-0000000008a3'), 'renglón adicional');

-- Aprobar y anular: solo administradores; solo el último vigente se anula.
select pg_temp.expect_error($$select public.approve_certificate('$$ || :'c1' || $$')$$, 'aprobar con rol editor', '42501');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
select public.approve_certificate(:'c1');
select pg_temp.expect_error($$select public.void_certificate('$$ || :'c1' || $$', 'x')$$, 'anular uno que no es el último', '22023');
select public.void_certificate(:'c2', 'Período mal cargado');
select pg_temp.check((select status = 'voided' from public.project_certificates where id = :'c2'), 'certificado 2 anulado');
-- Tras anular el 2, el siguiente vuelve a tomar como anterior al 1 y lleva el número 3.
select public.issue_certificate('00000000-0000-0000-0000-0000000001a1', public.obra_hoy() - 29, public.obra_hoy(),
  '33333333-3333-3333-3333-333333333333', '{"00000000-0000-0000-0000-0000000008a3": 200}') as c3 \gset
select pg_temp.check((select number = 3 and previous_amount = 50000 from public.project_certificates where id = :'c3'), 'certificado 3 tras anulación');

-- Y no ve certificados de X ni puede emitir sobre su obra.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.check((select count(*) = 0 from public.project_certificates), 'Y no ve certificados de X');
select pg_temp.check((select count(*) = 0 from public.project_certificate_items), 'Y no ve renglones de X');
select pg_temp.expect_error($$select * from public.preview_certificate('00000000-0000-0000-0000-0000000001a1', public.obra_hoy())$$, 'vista previa de obra ajena', '42501');
reset role;

-- Emitido = inmutable (salvo estado), incluso para el superusuario.
select pg_temp.expect_error($$update public.project_certificates set cumulative_amount = 1 where id = '$$ || :'c1' || $$'$$, 'modificar importe de certificado', '42501');
select pg_temp.expect_error($$update public.project_certificate_items set period_amount = 1 where certificate_id = '$$ || :'c1' || $$'$$, 'modificar renglón de certificado', '42501');
select pg_temp.expect_error($$update public.project_certificates set status = 'issued' where id = '$$ || :'c1' || $$'$$, 'volver de aprobado a emitido', '42501');

-- Borrar la obra arrastra toda su historia.
delete from public.projects where id = '00000000-0000-0000-0000-0000000001a1';
select pg_temp.check((select count(*) = 0 from public.project_certificates) and (select count(*) = 0 from public.progress_entries)
                     and (select count(*) = 0 from public.project_baselines), 'cascada al borrar la obra');

select 'OK 10_planificacion' as resultado;
