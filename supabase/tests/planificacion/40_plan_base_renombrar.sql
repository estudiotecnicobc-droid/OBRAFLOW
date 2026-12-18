-- Plan Base: renombrar la línea base. Solo cambia el nombre; el resto sigue inmutable.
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

-- La línea base que deja 30_contrato_cliente.sql (obra de la empresa X).
select id as lb, total_cost as costo, schedule_end as fin from public.project_baselines
 where project_id = '00000000-0000-0000-0000-0000000002c2' and number = 1 \gset

set role authenticated;
-- Otra empresa y lector: no.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.expect_error($$select public.rename_project_baseline('$$ || :'lb' || $$', 'Ajena')$$, 'renombrar línea base ajena', '42501');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select pg_temp.expect_error($$select public.rename_project_baseline('$$ || :'lb' || $$', 'Lector')$$, 'renombrar con rol lector', '42501');
-- Editor: sí. Nombre vacío o largo: no.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.expect_error($$select public.rename_project_baseline('$$ || :'lb' || $$', '   ')$$, 'nombre vacío', '22023');
select pg_temp.expect_error($$select public.rename_project_baseline('$$ || :'lb' || $$', repeat('x', 201))$$, 'nombre de más de 200 caracteres', '22023');
select public.rename_project_baseline(:'lb', '  Plan Base contractual  ');
select pg_temp.check((select name = 'Plan Base contractual' from public.project_baselines where id = :'lb'), 'nombre cambiado y recortado');
-- Update directo: no hay permiso.
select pg_temp.expect_error($$update public.project_baselines set name = 'x' where id = '$$ || :'lb' || $$'$$, 'update directo del nombre', '42501');
reset role;

-- Inmutable salvo el nombre, incluso para el superusuario.
select pg_temp.expect_error($$update public.project_baselines set total_cost = 1 where id = '$$ || :'lb' || $$'$$, 'cambiar el costo de la línea base', '42501');
select pg_temp.expect_error($$update public.project_baselines set name = 'y', schedule_end = schedule_end + 1 where id = '$$ || :'lb' || $$'$$, 'cambiar nombre y fechas juntos', '42501');
select pg_temp.check((select total_cost = :'costo' and schedule_end = :'fin' from public.project_baselines where id = :'lb'), 'costo y fechas intactos');
