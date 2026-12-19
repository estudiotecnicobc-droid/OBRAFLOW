-- Bitácora de obra: escritura solo por record_obra_log_entry, aislamiento por empresa e inmutabilidad.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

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
grant execute on all functions in schema pg_temp to authenticated;

-- Obra X (empresa X) y una tarea suya; una obra aparte para probar el borrado en cascada.
insert into public.projects (id, organization_id, name, start_date) values
  ('00000000-0000-0000-0000-0000000001c1', '00000000-0000-0000-0000-00000000000a', 'Obra bitácora X', public.obra_hoy() - 30),
  ('00000000-0000-0000-0000-0000000001c2', '00000000-0000-0000-0000-00000000000b', 'Obra bitácora Y', public.obra_hoy() - 30),
  ('00000000-0000-0000-0000-0000000001a9', '00000000-0000-0000-0000-00000000000a', 'Obra para borrar', public.obra_hoy() - 10);
insert into public.profiles (id, full_name) values ('00000000-0000-0000-0000-0000000000e1', 'Juan Pérez')
  on conflict (id) do update set full_name = excluded.full_name;
insert into public.project_tasks (id, organization_id, project_id, name, kind, sort_order, duration_mode, duration_days)
values ('00000000-0000-0000-0000-00000000b0a1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000001c1',
        'Losa — encofrado', 'work', 900, 'manual', 5)
on conflict (id) do nothing;

\set obra '00000000-0000-0000-0000-0000000001c1'
\set prefijo '00000000-0000-0000-0000-00000000000a/00000000-0000-0000-0000-0000000001c1/'

set role authenticated;
-- Otra empresa y lector: no escriben.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.expect_error($$select public.record_obra_log_entry('00000000-0000-0000-0000-0000000001c1', public.obra_hoy(), 'note', 'Ajena')$$, 'entrada en obra ajena', '42501');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select pg_temp.expect_error($$select public.record_obra_log_entry('00000000-0000-0000-0000-0000000001c1', public.obra_hoy(), 'note', 'Lector')$$, 'entrada con rol lector', '42501');

-- Editor: validaciones.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.expect_error($$select public.record_obra_log_entry('00000000-0000-0000-0000-0000000001c1', public.obra_hoy() + 1, 'note', 'Mañana')$$, 'fecha futura', '22023');
select pg_temp.expect_error($$select public.record_obra_log_entry('00000000-0000-0000-0000-0000000001c1', public.obra_hoy(), 'note', '   ')$$, 'texto vacío', '22023');
select pg_temp.expect_error($$select public.record_obra_log_entry('00000000-0000-0000-0000-0000000001c1', public.obra_hoy(), 'delay', 'Llovió')$$, 'demora sin motivo', '22023');
select pg_temp.expect_error($$select public.record_obra_log_entry('00000000-0000-0000-0000-0000000001c1', public.obra_hoy(), 'note', 'Nota', null, 2)$$, 'días perdidos en una nota', '22023');
select pg_temp.expect_error($$select public.record_obra_log_entry('00000000-0000-0000-0000-0000000001c1', public.obra_hoy(), 'cualquiera', 'x')$$, 'tipo desconocido', '23514');
select pg_temp.expect_error($$select public.record_obra_log_entry('00000000-0000-0000-0000-0000000001c2', public.obra_hoy(), 'note', 'Obra Y')$$, 'obra de otra empresa', '42501');
select pg_temp.expect_error($$select public.record_obra_log_entry('00000000-0000-0000-0000-0000000001a9', public.obra_hoy(), 'note', 'x', null, null, '00000000-0000-0000-0000-00000000b0a1')$$, 'tarea de otra obra', '22023');
select pg_temp.expect_error($$select public.record_obra_log_entry('00000000-0000-0000-0000-0000000001c1', public.obra_hoy(), 'note', 'x', null, null, null, array['00000000-0000-0000-0000-00000000000b/00000000-0000-0000-0000-0000000001c2/f.jpg'])$$, 'foto de otra empresa', '22023');
select pg_temp.expect_error($$select public.record_obra_log_entry('00000000-0000-0000-0000-0000000001c1', public.obra_hoy(), 'note', 'x', null, null, null, array['00000000-0000-0000-0000-00000000000a/00000000-0000-0000-0000-0000000001c1/../x.jpg'])$$, 'ruta con ..', '22023');
select pg_temp.expect_error($$select public.record_obra_log_entry('00000000-0000-0000-0000-0000000001c1', public.obra_hoy(), 'note', 'x', null, null, null, array_fill('00000000-0000-0000-0000-00000000000a/00000000-0000-0000-0000-0000000001c1/f.jpg'::text, array[7]))$$, 'más de 6 fotos', '22023');

-- Entradas válidas.
select public.record_obra_log_entry(:'obra', public.obra_hoy() - 1, 'delay', '  Llovió toda la mañana.  ', 'rain', 1,
  '00000000-0000-0000-0000-00000000b0a1', array[:'prefijo' || 'a.jpg', :'prefijo' || 'b.jpg']) as demora \gset
select public.record_obra_log_entry(:'obra', public.obra_hoy(), 'visit', 'Visita de la dirección de obra.') as visita \gset
select pg_temp.check((select body = 'Llovió toda la mañana.' and task_name = 'Losa — encofrado' and author_name = 'Juan Pérez'
  and cardinality(photo_paths) = 2 and lost_days = 1 from public.obra_log_entries where id = :'demora'), 'demora guardada con tarea, autor y fotos');

-- Corrección: con motivo, una sola vez.
select pg_temp.expect_error($$select public.record_obra_log_entry('00000000-0000-0000-0000-0000000001c1', public.obra_hoy(), 'visit', 'Corregida', null, null, null, '{}', '$$ || :'visita' || $$')$$, 'corrección sin motivo', '22023');
select public.record_obra_log_entry(:'obra', public.obra_hoy(), 'visit', 'Visita de la dirección de obra. Sin observaciones.', null, null, null, '{}', :'visita', 'Faltaba el resultado') as corregida \gset
select pg_temp.expect_error($$select public.record_obra_log_entry('00000000-0000-0000-0000-0000000001c1', public.obra_hoy(), 'visit', 'Otra', null, null, null, '{}', '$$ || :'visita' || $$', 'otra vez')$$, 'corregir dos veces la misma', '22023');

-- Sin escritura directa.
select pg_temp.expect_error($$insert into public.obra_log_entries (organization_id, project_id, entry_date, kind, body) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000001c1', current_date, 'note', 'directo')$$, 'insert directo', '42501');
select pg_temp.expect_error($$update public.obra_log_entries set body = 'x' where id = '$$ || :'demora' || $$'$$, 'update directo', '42501');

-- Lectura: lector de la empresa sí, otra empresa no.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select pg_temp.check((select count(*) = 3 from public.obra_log_entries where project_id = :'obra'), 'el lector ve las 3 entradas');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.check((select count(*) = 0 from public.obra_log_entries), 'otra empresa no ve nada');
reset role;

-- Inmutable incluso para el dueño de la tabla.
select pg_temp.expect_error($$update public.obra_log_entries set body = 'x' where id = '$$ || :'demora' || $$'$$, 'modificar una entrada', '42501');
select pg_temp.expect_error($$delete from public.obra_log_entries where id = '$$ || :'demora' || $$'$$, 'borrar una entrada', '42501');

-- Al borrar la obra se borra su bitácora.
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select public.record_obra_log_entry('00000000-0000-0000-0000-0000000001a9', public.obra_hoy(), 'note', 'Se borra con la obra');
reset role;
delete from public.projects where id = '00000000-0000-0000-0000-0000000001a9';
select pg_temp.check((select count(*) = 0 from public.obra_log_entries where project_id = '00000000-0000-0000-0000-0000000001a9'), 'cascada al borrar la obra');

-- Anónimo: no ejecuta la función.
select pg_temp.check(not has_function_privilege('anon', 'public.record_obra_log_entry(uuid, date, text, text, text, numeric, uuid, text[], uuid, text)', 'execute'), 'anon sin EXECUTE');

\echo 'bitácora: OK'
