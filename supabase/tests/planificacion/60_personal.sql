-- Personal: aislamiento entre empresas, roles, asignación a obras y tareas, y borrado en cadena.
-- Empresas X e Y y sus miembros vienen de 10_planificacion.sql (c1 dueño, e1 editor, f1 lector en X; c2 dueño en Y).
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create function pg_temp.expect_error(p_sql text, p_label text, p_state text) returns void language plpgsql as $$
declare v_state text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate;
    if v_state <> p_state then
      raise exception 'FALLA: % falló con % y se esperaba %', p_label, v_state, p_state;
    end if;
    return;
  end;
  raise exception 'FALLA: % debía rechazarse y se ejecutó', p_label;
end $$;
create function pg_temp.check(p_ok boolean, p_label text) returns void language plpgsql as $$
begin
  if p_ok is not true then raise exception 'FALLA: %', p_label; end if;
end $$;
create function pg_temp.afectadas(p_sql text) returns integer language plpgsql as $$
declare n integer;
begin
  execute p_sql; get diagnostics n = row_count; return n;
end $$;
create function pg_temp.u(p text) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || p)::uuid $$;
grant execute on all functions in schema pg_temp to authenticated;

insert into public.projects (id, organization_id, name, start_date) values
  (pg_temp.u('0000000006a1'), pg_temp.u('00000000000a'), 'Personal X1', current_date),
  (pg_temp.u('0000000006a2'), pg_temp.u('00000000000a'), 'Personal X2', current_date),
  (pg_temp.u('0000000006b1'), pg_temp.u('00000000000b'), 'Personal Y', current_date);

set role authenticated;
-- Editor de X: plan, personal y asignaciones.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select public.save_project_plan(pg_temp.u('0000000006a1'), null, jsonb_build_array(
  jsonb_build_object('id', pg_temp.u('00000000da01'), 'name', 'Muros', 'duration_mode', 'manual', 'duration_days', 5),
  jsonb_build_object('id', pg_temp.u('00000000da02'), 'name', 'Revoque', 'duration_mode', 'manual', 'duration_days', 3)), '[]', '[]', '[]');
insert into public.staff (id, organization_id, kind, name, trade, team_size) values
  (pg_temp.u('00000000e501'), pg_temp.u('00000000000a'), 'team', 'Equipo Ramón', 'Albañil', 3),
  (pg_temp.u('00000000e502'), pg_temp.u('00000000000a'), 'person', null, 'Electricista', null);
insert into public.project_staff (project_id, staff_id, organization_id) values
  (pg_temp.u('0000000006a2'), pg_temp.u('00000000e502'), pg_temp.u('00000000000a'));
insert into public.project_task_staff (task_id, staff_id, project_id, organization_id) values
  (pg_temp.u('00000000da01'), pg_temp.u('00000000e501'), pg_temp.u('0000000006a1'), pg_temp.u('00000000000a')),
  (pg_temp.u('00000000da02'), pg_temp.u('00000000e501'), pg_temp.u('0000000006a1'), pg_temp.u('00000000000a'));
select pg_temp.check(pg_temp.afectadas($$update public.staff set is_active = false where id = '00000000-0000-0000-0000-00000000e502'$$) = 1, 'el editor modifica');

-- Datos inválidos.
select pg_temp.expect_error($$insert into public.staff (organization_id) values ('00000000-0000-0000-0000-00000000000a')$$, 'sin nombre ni oficio', '23514');
select pg_temp.expect_error($$insert into public.staff (organization_id, name) values ('00000000-0000-0000-0000-00000000000a', '  ')$$, 'nombre en blanco', '23514');
select pg_temp.expect_error($$insert into public.staff (organization_id, name, team_size) values ('00000000-0000-0000-0000-00000000000a', 'Luis', 3)$$, 'persona con tamaño de equipo', '23514');
select pg_temp.expect_error($$update public.staff set organization_id = '00000000-0000-0000-0000-00000000000b'$$, 'cambiar de empresa', '42501');
-- La tarea tiene que ser de la obra indicada.
select pg_temp.expect_error($$insert into public.project_task_staff (task_id, staff_id, project_id, organization_id) values
  ('00000000-0000-0000-0000-00000000da01','00000000-0000-0000-0000-00000000e502','00000000-0000-0000-0000-0000000006a2','00000000-0000-0000-0000-00000000000a')$$, 'tarea de otra obra', '23503');

-- Lector de X: ve, no escribe.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select pg_temp.check((select count(*) = 2 from public.staff) and (select count(*) = 2 from public.project_task_staff), 'el lector ve el personal');
select pg_temp.expect_error($$insert into public.staff (organization_id, name) values ('00000000-0000-0000-0000-00000000000a', 'Intruso')$$, 'alta con rol lector', '42501');
select pg_temp.expect_error($$insert into public.project_staff (project_id, staff_id, organization_id) values
  ('00000000-0000-0000-0000-0000000006a1','00000000-0000-0000-0000-00000000e501','00000000-0000-0000-0000-00000000000a')$$, 'asignar con rol lector', '42501');
select pg_temp.check(pg_temp.afectadas('update public.staff set name = ''x''') = 0, 'el lector no modifica');
select pg_temp.check(pg_temp.afectadas('delete from public.project_task_staff') = 0, 'el lector no desasigna');

-- Dueño de Y: no ve ni toca X, y no puede cruzar personal ni obras.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.check(not exists (select 1 from public.staff) and not exists (select 1 from public.project_staff)
  and not exists (select 1 from public.project_task_staff), 'Y no ve el personal de X');
select pg_temp.check(pg_temp.afectadas('delete from public.staff') = 0, 'Y no borra personal de X');
select pg_temp.check(pg_temp.afectadas('update public.staff set name = ''x''') = 0, 'Y no modifica personal de X');
select pg_temp.expect_error($$insert into public.staff (organization_id, name) values ('00000000-0000-0000-0000-00000000000a', 'Intruso')$$, 'alta en otra empresa', '42501');
select pg_temp.expect_error($$insert into public.project_staff (project_id, staff_id, organization_id) values
  ('00000000-0000-0000-0000-0000000006b1','00000000-0000-0000-0000-00000000e501','00000000-0000-0000-0000-00000000000b')$$, 'personal ajeno en obra propia', '23503');
select pg_temp.expect_error($$insert into public.project_staff (project_id, staff_id, organization_id) values
  ('00000000-0000-0000-0000-0000000006a1','00000000-0000-0000-0000-00000000e501','00000000-0000-0000-0000-00000000000a')$$, 'escribir en obra ajena', '42501');

-- Sin sesión: nada.
reset role; set role anon; set request.jwt.claim.sub = '';
select pg_temp.expect_error('select * from public.staff', 'lectura anónima', '42501');
reset role; set role authenticated;

-- Guardar el plan conserva las asignaciones; quitar una tarea borra solo la suya.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select public.save_project_plan(pg_temp.u('0000000006a1'), 1, jsonb_build_array(
  jsonb_build_object('id', pg_temp.u('00000000da01'), 'name', 'Muros PB', 'duration_mode', 'manual', 'duration_days', 6)), '[]', '[]', '[]');
select pg_temp.check((select array_agg(task_id) = array[pg_temp.u('00000000da01')] from public.project_task_staff), 'queda solo la tarea que sigue');
-- Borrar a la persona limpia sus asignaciones; borrar la obra no borra a la persona.
delete from public.projects where id = pg_temp.u('0000000006a2');
select pg_temp.check(not exists (select 1 from public.project_staff) and (select count(*) = 2 from public.staff), 'borrar la obra conserva el personal');
delete from public.staff where id = pg_temp.u('00000000e501');
select pg_temp.check(not exists (select 1 from public.project_task_staff), 'borrar a la persona borra sus asignaciones');
reset role;
