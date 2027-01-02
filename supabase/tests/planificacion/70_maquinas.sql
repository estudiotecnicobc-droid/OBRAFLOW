-- Máquinas: aislamiento entre empresas, roles y datos válidos.
-- Empresas X e Y y sus miembros vienen de 10_planificacion.sql (e1 editor, f1 lector en X; c2 dueño en Y).
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create function pg_temp.expect_error(p_sql text, p_label text, p_state text) returns void language plpgsql as $$
declare v_state text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate;
    if v_state <> p_state then raise exception 'FALLA: % falló con % y se esperaba %', p_label, v_state, p_state; end if;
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
  (pg_temp.u('0000000007a1'), pg_temp.u('00000000000a'), 'Máquinas X', current_date),
  (pg_temp.u('0000000007b1'), pg_temp.u('00000000000b'), 'Máquinas Y', current_date);

set role authenticated;
-- Editor de X: guarda y vuelve a guardar, como la app (upsert).
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
insert into public.company_equipment (organization_id, equipment_id, purchase_price, life_days, owned_since)
  values (pg_temp.u('00000000000a'), 'hormigonera', 500000, 600, now());
insert into public.company_equipment (organization_id, equipment_id, owned_since, owned_until)
  values (pg_temp.u('00000000000a'), 'hormigonera', now(), now())
  on conflict (organization_id, equipment_id) do update set owned_until = excluded.owned_until;
insert into public.project_equipment (project_id, organization_id, choices)
  values (pg_temp.u('0000000007a1'), pg_temp.u('00000000000a'), '{"hormigonera":"own"}');
insert into public.project_equipment (project_id, organization_id, choices, charge_wear)
  values (pg_temp.u('0000000007a1'), pg_temp.u('00000000000a'), '{"hormigonera":"own","andamio":"contractor","placa":"rent"}', false)
  on conflict (project_id) do update set choices = excluded.choices, charge_wear = excluded.charge_wear;
select pg_temp.check((select purchase_price = 500000 and owned_until is not null from public.company_equipment), 'actualiza la máquina');
select pg_temp.check((select choices->>'andamio' = 'contractor' and not charge_wear from public.project_equipment), 'actualiza la obra');

-- Datos inválidos.
select pg_temp.expect_error($$insert into public.company_equipment (organization_id, equipment_id, purchase_price) values ('00000000-0000-0000-0000-00000000000a', 'placa', 0)$$, 'precio cero', '23514');
select pg_temp.expect_error($$insert into public.company_equipment (organization_id, equipment_id) values ('00000000-0000-0000-0000-00000000000a', 'Placa <b>')$$, 'clave inválida', '23514');
select pg_temp.expect_error($$update public.project_equipment set choices = '{"placa":"gratis"}'$$, 'elección desconocida', '23514');
select pg_temp.expect_error($$update public.project_equipment set choices = '{"placa":1}'$$, 'elección que no es texto', '23514');
select pg_temp.expect_error($$update public.project_equipment set choices = '{"placa":["own"]}'$$, 'elección en lista', '23514');
select pg_temp.expect_error($$update public.project_equipment set choices = '[]'$$, 'elecciones que no son un objeto', '23514');

-- Lector de X: ve, no escribe.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select pg_temp.check((select count(*) = 1 from public.company_equipment) and (select count(*) = 1 from public.project_equipment), 'el lector ve');
select pg_temp.check(pg_temp.afectadas('update public.project_equipment set charge_wear = true') = 0, 'el lector no modifica la obra');
select pg_temp.expect_error($$insert into public.company_equipment (organization_id, equipment_id) values ('00000000-0000-0000-0000-00000000000a', 'placa')$$, 'alta con rol lector', '42501');

-- Dueño de Y: no ve ni toca X, y no puede cruzar obras.
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.check(not exists (select 1 from public.company_equipment) and not exists (select 1 from public.project_equipment), 'Y no ve lo de X');
select pg_temp.check(pg_temp.afectadas('update public.company_equipment set purchase_price = 1') = 0, 'Y no modifica lo de X');
select pg_temp.expect_error($$insert into public.project_equipment (project_id, organization_id) values ('00000000-0000-0000-0000-0000000007b1','00000000-0000-0000-0000-00000000000a')$$, 'escribir en otra empresa', '42501');
insert into public.project_equipment (project_id, organization_id) values (pg_temp.u('0000000007b1'), pg_temp.u('00000000000b'));
select pg_temp.expect_error($$update public.project_equipment set project_id = '00000000-0000-0000-0000-0000000007a1'$$, 'tomar una obra ajena', '23505');

-- Sin sesión: nada.
reset role; set role anon; set request.jwt.claim.sub = '';
select pg_temp.expect_error('select * from public.company_equipment', 'lectura anónima', '42501');
select pg_temp.expect_error('select * from public.project_equipment', 'lectura anónima de obras', '42501');
reset role;

-- Borrar la obra borra su elección.
delete from public.projects where id in (pg_temp.u('0000000007a1'), pg_temp.u('0000000007b1'));
select pg_temp.check(not exists (select 1 from public.project_equipment), 'borrar la obra borra su elección');
