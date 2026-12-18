-- Permisos por obra: qué ve y qué hace cada rol, en qué obras, y quién arma el equipo.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- Empresa P: obras P1 y P2. Empresa Q: obra Q1.
-- Usuarios (sufijo): o dueño, a admin, e editor (anterior), v viewer (anterior),
-- j jefe P1, k jefe P1 sin costos, p personal P1, l lector P1, c lector P1 con costos, s miembro sin obra, q dueño Q.
insert into auth.users (id, email, email_confirmed_at)
select ('00000000-0000-0000-0000-0000000009' || x)::uuid, x || '@permisos.test', now()
from unnest(array['a0','a1','a2','a3','a4','a5','a6','a7','a8','a9','b0']) x;

insert into public.organizations (id, name) values
  ('00000000-0000-0000-0000-000000000901', 'Empresa P'),
  ('00000000-0000-0000-0000-000000000902', 'Empresa Q');
insert into public.organization_members (organization_id, user_id, role) values
  ('00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-0000000009a0', 'owner'),
  ('00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-0000000009a1', 'admin'),
  ('00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-0000000009a2', 'editor'),
  ('00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-0000000009a3', 'viewer'),
  ('00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-0000000009a4', 'member'),
  ('00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-0000000009a5', 'member'),
  ('00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-0000000009a6', 'member'),
  ('00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-0000000009a7', 'member'),
  ('00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-0000000009a8', 'member'),
  ('00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-0000000009a9', 'member'),
  ('00000000-0000-0000-0000-000000000902', '00000000-0000-0000-0000-0000000009b0', 'owner');
insert into public.projects (id, organization_id, name, start_date) values
  ('00000000-0000-0000-0000-000000000911', '00000000-0000-0000-0000-000000000901', 'P1', current_date - 30),
  ('00000000-0000-0000-0000-000000000912', '00000000-0000-0000-0000-000000000901', 'P2', current_date - 30),
  ('00000000-0000-0000-0000-000000000921', '00000000-0000-0000-0000-000000000902', 'Q1', current_date - 30);
insert into public.tasks (id, organization_id, name, unit) values
  ('00000000-0000-0000-0000-000000000931', '00000000-0000-0000-0000-000000000901', 'Mampostería', 'm2'),
  ('00000000-0000-0000-0000-000000000932', '00000000-0000-0000-0000-000000000902', 'Mampostería', 'm2');
insert into public.budget_items (id, project_id, organization_id, task_id, quantity) values
  ('00000000-0000-0000-0000-000000000941', '00000000-0000-0000-0000-000000000911', '00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-000000000931', 100),
  ('00000000-0000-0000-0000-000000000942', '00000000-0000-0000-0000-000000000912', '00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-000000000931', 50),
  ('00000000-0000-0000-0000-000000000943', '00000000-0000-0000-0000-000000000921', '00000000-0000-0000-0000-000000000902', '00000000-0000-0000-0000-000000000932', 10);
insert into public.project_members (project_id, user_id, role, can_view_costs) values
  ('00000000-0000-0000-0000-000000000911', '00000000-0000-0000-0000-0000000009a4', 'jefe', null),
  ('00000000-0000-0000-0000-000000000911', '00000000-0000-0000-0000-0000000009a5', 'jefe', false),
  ('00000000-0000-0000-0000-000000000911', '00000000-0000-0000-0000-0000000009a6', 'personal', null),
  ('00000000-0000-0000-0000-000000000911', '00000000-0000-0000-0000-0000000009a7', 'lector', null),
  ('00000000-0000-0000-0000-000000000911', '00000000-0000-0000-0000-0000000009a8', 'lector', true);

create function pg_temp.check(p_ok boolean, p_label text) returns void language plpgsql as $$
begin
  if p_ok is not true then raise exception 'FALLA: %', p_label; end if;
  raise notice 'ok: %', p_label;
end $$;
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
    raise notice 'ok: % rechazado (%)', p_label, v_state;
    return;
  end;
  raise exception 'FALLA: % debía rechazarse y se ejecutó', p_label;
end $$;
-- Como usuario: obras visibles, ítems visibles y permisos sobre P1.
create function pg_temp.como(p_sufijo text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000009' || p_sufijo, false);
end $$;
create function pg_temp.vistas() returns text language sql as $$
  select (select count(*) from public.projects where organization_id = '00000000-0000-0000-0000-000000000901') || ' obras, '
      || (select count(*) from public.budget_items where organization_id = '00000000-0000-0000-0000-000000000901') || ' ítems'
$$;
create function pg_temp.p1(p_permiso text) returns boolean language sql as $$
  select public.obra_puede('00000000-0000-0000-0000-000000000911', p_permiso)
$$;
grant execute on all functions in schema pg_temp to authenticated;

-- ── 1. Matriz de cada rol (función pura) ───────────────────────────────────
select pg_temp.check(public.obra_permiso_efectivo('jefe', null, null, null, null, 'edit_budget'), 'jefe edita presupuesto por defecto');
select pg_temp.check(not public.obra_permiso_efectivo('jefe', false, true, null, null, 'edit_budget'), 'editar presupuesto necesita ver costos');
select pg_temp.check(public.obra_permiso_efectivo('jefe', null, null, false, null, 'record_progress'), 'jefe carga avance siempre (no se apaga)');
select pg_temp.check(not public.obra_permiso_efectivo('personal', true, true, null, true, 'view_costs'), 'personal nunca ve costos');
select pg_temp.check(not public.obra_permiso_efectivo('personal', null, null, false, null, 'record_progress'), 'personal: carga de avance se puede apagar');
select pg_temp.check(not public.obra_permiso_efectivo('lector', null, null, null, null, 'view_costs'), 'lector sin costos por defecto');
select pg_temp.check(public.obra_permiso_efectivo('lector', true, null, null, null, 'view_costs'), 'lector con costos si se prende');
select pg_temp.check(not public.obra_permiso_efectivo('lector', true, true, true, true, 'edit_budget'), 'lector nunca edita');
select pg_temp.check(not public.obra_permiso_efectivo('jefe', null, null, null, null, 'inventado'), 'permiso desconocido = no');

-- ── 2. Qué ve cada uno ─────────────────────────────────────────────────────
set role authenticated;
select pg_temp.como('a0'); select pg_temp.check(pg_temp.vistas() = '2 obras, 2 ítems', 'dueño ve todo');
select pg_temp.como('a1'); select pg_temp.check(pg_temp.vistas() = '2 obras, 2 ítems', 'admin ve todo');
select pg_temp.como('a2'); select pg_temp.check(pg_temp.vistas() = '2 obras, 2 ítems', 'editor (anterior) sigue viendo todo');
select pg_temp.como('a3'); select pg_temp.check(pg_temp.vistas() = '2 obras, 2 ítems', 'viewer (anterior) sigue viendo todo');
select pg_temp.como('a4'); select pg_temp.check(pg_temp.vistas() = '1 obras, 1 ítems', 'jefe: solo P1, con costos');
select pg_temp.como('a5'); select pg_temp.check(pg_temp.vistas() = '1 obras, 0 ítems', 'jefe sin costos: P1 sin ítems');
select pg_temp.como('a6'); select pg_temp.check(pg_temp.vistas() = '1 obras, 0 ítems', 'personal: P1 sin ítems');
select pg_temp.como('a7'); select pg_temp.check(pg_temp.vistas() = '1 obras, 0 ítems', 'lector: P1 sin ítems');
select pg_temp.como('a8'); select pg_temp.check(pg_temp.vistas() = '1 obras, 1 ítems', 'lector con costos: P1 con ítems');
select pg_temp.como('a9'); select pg_temp.check(pg_temp.vistas() = '0 obras, 0 ítems', 'miembro sin obra no ve nada');
select pg_temp.como('b0'); select pg_temp.check(pg_temp.vistas() = '0 obras, 0 ítems', 'otra empresa no ve nada');
select pg_temp.check((select count(*) from public.project_members) = 0, 'otra empresa no ve el equipo');
select pg_temp.como('a6'); select pg_temp.check((select count(*) from public.project_members) = 5, 'personal ve el equipo de su obra');

-- ── 3. Escritura directa ───────────────────────────────────────────────────
select pg_temp.como('a4');
update public.budget_items set quantity = 101 where id = '00000000-0000-0000-0000-000000000941';
select pg_temp.check((select count(*) from public.budget_items where quantity = 101) = 1, 'jefe edita un ítem de su obra');
insert into public.budget_items (project_id, organization_id, task_id, quantity)
values ('00000000-0000-0000-0000-000000000911', '00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-000000000931', 5);
select pg_temp.check((select count(*) from public.budget_items where quantity = 5) = 1, 'jefe agrega un ítem en su obra');
select pg_temp.expect_error($q$insert into public.budget_items (project_id, organization_id, task_id, quantity)
  values ('00000000-0000-0000-0000-000000000912', '00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-000000000931', 7)$q$,
  'jefe agrega un ítem en otra obra', '42501');
select pg_temp.expect_error($q$insert into public.projects (organization_id, name, start_date)
  values ('00000000-0000-0000-0000-000000000901', 'Nueva', current_date)$q$, 'miembro crea una obra', '42501');
delete from public.projects where id = '00000000-0000-0000-0000-000000000911';
select pg_temp.check((select count(*) from public.projects where id = '00000000-0000-0000-0000-000000000911') = 1, 'miembro no borra obras');
update public.projects set name = 'P1 renombrada' where id = '00000000-0000-0000-0000-000000000911';
select pg_temp.como('a5');
update public.budget_items set quantity = 999 where project_id = '00000000-0000-0000-0000-000000000911';
select pg_temp.como('a4');
select pg_temp.check((select count(*) from public.budget_items where quantity = 999) = 0, 'jefe sin costos no edita ítems');
select pg_temp.check((select name from public.projects where id = '00000000-0000-0000-0000-000000000911') = 'P1 renombrada', 'jefe edita su obra');
select pg_temp.como('a6');
select pg_temp.expect_error($q$insert into public.budget_items (project_id, organization_id, task_id, quantity)
  values ('00000000-0000-0000-0000-000000000911', '00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-000000000931', 8)$q$,
  'personal agrega un ítem', '42501');
select pg_temp.como('a0');
insert into public.projects (organization_id, name, start_date) values ('00000000-0000-0000-0000-000000000901', 'P3 del dueño', current_date);
select pg_temp.check((select count(*) from public.projects where name = 'P3 del dueño') = 1, 'el dueño sigue creando obras');

-- ── 4. Funciones: avance por obra ──────────────────────────────────────────
select pg_temp.como('a6');
select public.record_progress('00000000-0000-0000-0000-000000000941', current_date - 1, 'percent', 10);
reset role;
select pg_temp.check((select count(*) from public.progress_entries where budget_item_id = '00000000-0000-0000-0000-000000000941') = 1, 'personal carga avance en su obra');
set role authenticated;
select pg_temp.expect_error($q$select public.record_progress('00000000-0000-0000-0000-000000000942', current_date - 1, 'percent', 10)$q$,
  'personal carga avance en otra obra', '42501');
select pg_temp.como('a7');
select pg_temp.expect_error($q$select public.record_progress('00000000-0000-0000-0000-000000000941', current_date - 1, 'percent', 20)$q$,
  'lector carga avance', '42501');
select pg_temp.como('a5');
select public.record_progress('00000000-0000-0000-0000-000000000941', current_date - 1, 'percent', 20);
select pg_temp.check(pg_temp.p1('issue_certificates') and not pg_temp.p1('view_costs'), 'jefe sin costos puede certificar');
select pg_temp.como('a2');
select public.record_progress('00000000-0000-0000-0000-000000000942', current_date - 1, 'percent', 5);
select pg_temp.como('a3');
select pg_temp.expect_error($q$select public.record_progress('00000000-0000-0000-0000-000000000942', current_date - 1, 'percent', 6)$q$,
  'viewer (anterior) carga avance', '42501');

-- ── 5. Equipo de la obra ───────────────────────────────────────────────────
select pg_temp.como('a4');
insert into public.project_members (project_id, user_id, role)
values ('00000000-0000-0000-0000-000000000911', '00000000-0000-0000-0000-0000000009a9', 'lector');
select pg_temp.check(pg_temp.vistas() is not null, 'jefe suma un lector a su obra');
select pg_temp.expect_error($q$insert into public.project_members (project_id, user_id, role)
  values ('00000000-0000-0000-0000-000000000912', '00000000-0000-0000-0000-0000000009a9', 'lector')$q$, 'jefe suma gente a otra obra', '42501');
select pg_temp.expect_error($q$update public.project_members set role = 'jefe' where user_id = '00000000-0000-0000-0000-0000000009a9'$q$,
  'jefe nombra a otro jefe', '42501');
update public.project_members set can_view_costs = true where user_id = '00000000-0000-0000-0000-0000000009a9';
select pg_temp.check((select can_view_costs from public.project_members where user_id = '00000000-0000-0000-0000-0000000009a9'), 'jefe con costos le da costos a un lector');
select pg_temp.como('a5');
select pg_temp.expect_error($q$update public.project_members set can_view_costs = true where user_id = '00000000-0000-0000-0000-0000000009a7'$q$,
  'jefe sin costos le da costos a un lector', '42501');
select pg_temp.como('a6');
delete from public.project_members where user_id = '00000000-0000-0000-0000-0000000009a7';
select pg_temp.check((select count(*) from public.project_members where user_id = '00000000-0000-0000-0000-0000000009a7') = 1, 'personal no puede sacar a nadie');
select pg_temp.expect_error($q$insert into public.project_members (project_id, user_id, role)
  values ('00000000-0000-0000-0000-000000000911', '00000000-0000-0000-0000-0000000009a3', 'lector')$q$, 'personal suma gente', '42501');

select pg_temp.como('a0');
insert into public.project_members (project_id, user_id, role)
values ('00000000-0000-0000-0000-000000000912', '00000000-0000-0000-0000-0000000009a4', 'jefe');
select pg_temp.como('a4');
select pg_temp.check(pg_temp.vistas() = '2 obras, 3 ítems', 'el dueño nombra jefe de P2 y ya la ve');
select pg_temp.como('a0');
select pg_temp.expect_error($q$insert into public.project_members (project_id, user_id, role)
  values ('00000000-0000-0000-0000-000000000911', '00000000-0000-0000-0000-0000000009b0', 'lector')$q$,
  'sumar a una persona de otra empresa', '23514');
select pg_temp.como('b0');
select pg_temp.expect_error($q$insert into public.project_members (project_id, user_id, role)
  values ('00000000-0000-0000-0000-000000000911', '00000000-0000-0000-0000-0000000009b0', 'jefe')$q$,
  'dueño de otra empresa se suma a una obra ajena (lo frena el control de empresa)', '23514');
reset role;

-- ── 6. Salir de la empresa saca de sus obras ───────────────────────────────
delete from public.organization_members
where organization_id = '00000000-0000-0000-0000-000000000901' and user_id = '00000000-0000-0000-0000-0000000009a4';
select pg_temp.check((select count(*) from public.project_members where user_id = '00000000-0000-0000-0000-0000000009a4') = 0, 'baja de la empresa = baja de sus obras');

-- ── 7. Permisos de ejecución ───────────────────────────────────────────────
select pg_temp.check(not has_function_privilege('authenticated', 'public.obra_exigir(uuid, text)', 'execute'), 'obra_exigir no es ejecutable por clientes');
select pg_temp.check(not has_function_privilege('anon', 'public.obras_con_permiso(text)', 'execute'), 'anon no ejecuta obras_con_permiso');

\echo 'permisos por obra: todos los casos pasaron'
