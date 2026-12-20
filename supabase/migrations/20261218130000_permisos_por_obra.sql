-- Permisos por obra (F1 de «varios usuarios por obra»; diseño en el doc del proyecto claude/usuarios-por-obra.md).
--
-- Qué agrega:
--   1. Rol de empresa nuevo 'member': entra a la empresa pero solo ve las obras asignadas.
--      owner/admin siguen viendo todo. editor y viewer conservan su alcance de toda la empresa
--      (roles anteriores; se convierten a member en un paso aparte, con OK de Gonzalo).
--   2. Tabla project_members: rol por obra (jefe / personal / lector) y cuatro ajustes por persona
--      (ver costos, editar presupuesto, cargar avance, emitir certificados). null = valor del rol.
--   3. obras_con_permiso(permiso) y obra_puede(obra, permiso): única fuente de verdad de los permisos.
--      Permisos: view, view_costs, edit_budget, edit_plan, record_progress, issue_certificates, manage_team.
--   4. Políticas RESTRICTIVAS por obra en las tablas de obra (lectura y escritura directa), más
--      políticas permisivas para que un member escriba en las obras donde puede.
--   5. Las funciones de planificación, avance y certificados controlan por obra (obra_exigir) en
--      vez de por rol de empresa. Aprobar y anular certificados sigue siendo de owner/admin.
--
-- Para owner, admin, editor y viewer no cambia nada: obras_con_permiso les devuelve todas las obras
-- de su empresa con los mismos permisos de hoy. Ningún usuario de producción es 'member' todavía.
-- Pendiente antes de invitar 'member' (F2): leer el presupuesto sin costos (vistas o RPC) y ocultar
-- precios del catálogo de la empresa a quien no ve costos.
-- Reversión: supabase/rollback/20261218130000_revertir_permisos_por_obra.sql

-- ── 1. Rol 'member' en la empresa ────────────────────────────────────────────
alter table public.organization_members drop constraint if exists organization_members_role_check;
alter table public.organization_members add constraint organization_members_role_check
  check (role = any (array['owner', 'admin', 'editor', 'viewer', 'member']));

drop policy if exists org_members_update_role on public.organization_members;
create policy org_members_update_role on public.organization_members for update to authenticated
  using (public.is_org_admin(organization_id) and role <> 'owner')
  with check (public.is_org_admin(organization_id) and role = any (array['admin', 'editor', 'viewer', 'member']));

-- ── 2. Miembros de cada obra ─────────────────────────────────────────────────
create table public.project_members (
  id                     uuid primary key default gen_random_uuid(),
  organization_id        uuid not null references public.organizations(id) on delete cascade,
  project_id             uuid not null references public.projects(id) on delete cascade,
  user_id                uuid not null,
  role                   text not null check (role in ('jefe', 'personal', 'lector')),
  can_view_costs         boolean,
  can_edit_budget        boolean,
  can_record_progress    boolean,
  can_issue_certificates boolean,
  created_by             uuid default auth.uid(),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  unique (project_id, user_id)
);
do $$ begin
  if to_regclass('auth.users') is not null then
    alter table public.project_members
      add constraint project_members_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;
  end if;
end $$;
create index project_members_user_idx on public.project_members (user_id, organization_id);

comment on table public.project_members is
  'Rol de cada persona en cada obra. Los can_* en null toman el valor del rol (ver obra_permiso_efectivo).';

-- Empresa = la de la obra; la persona tiene que ser de la empresa.
create or replace function public.project_members_consistencia()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select p.organization_id into new.organization_id from public.projects p where p.id = new.project_id;
  if new.organization_id is null then
    raise exception 'Obra inexistente' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.organization_members om
                 where om.organization_id = new.organization_id and om.user_id = new.user_id) then
    raise exception 'La persona no es miembro de la empresa de esta obra' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger trg_project_members_consistencia
  before insert or update on public.project_members
  for each row execute function public.project_members_consistencia();

-- Si sale de la empresa, sale de sus obras.
create or replace function public.project_members_baja_empresa()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.project_members pm
  where pm.organization_id = old.organization_id and pm.user_id = old.user_id;
  return old;
end $$;
create trigger trg_project_members_baja_empresa
  after delete on public.organization_members
  for each row execute function public.project_members_baja_empresa();

revoke all on function public.project_members_consistencia() from public, anon, authenticated;
revoke all on function public.project_members_baja_empresa() from public, anon, authenticated;

-- ── 3. Permisos ──────────────────────────────────────────────────────────────
-- Valores por rol, con los ajustes por persona. Lo que el rol no deja ajustar se ignora.
-- Editar presupuesto necesita ver costos.
create or replace function public.obra_permiso_efectivo(
  p_role text, p_view_costs boolean, p_edit_budget boolean, p_record_progress boolean,
  p_issue_certificates boolean, p_permiso text)
returns boolean language sql immutable set search_path = '' as $$
  with e as (
    select
      case p_role when 'jefe' then coalesce(p_view_costs, true)
                  when 'lector' then coalesce(p_view_costs, false)
                  else false end as view_costs,
      case p_role when 'jefe' then coalesce(p_edit_budget, true) else false end as edit_budget,
      case p_role when 'jefe' then true
                  when 'personal' then coalesce(p_record_progress, true)
                  else false end as record_progress,
      case p_role when 'jefe' then coalesce(p_issue_certificates, true) else false end as issue_certificates
  )
  select case p_permiso
    when 'view'               then p_role in ('jefe', 'personal', 'lector')
    when 'view_costs'         then e.view_costs
    when 'edit_budget'        then e.edit_budget and e.view_costs
    when 'edit_plan'          then p_role = 'jefe'
    when 'record_progress'    then e.record_progress
    when 'issue_certificates' then e.issue_certificates
    when 'manage_team'        then p_role = 'jefe'
    else false end
  from e
$$;

-- Obras del usuario actual donde tiene el permiso.
create or replace function public.obras_con_permiso(p_permiso text)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select p.id
  from public.projects p
  join public.organization_members om
    on om.organization_id = p.organization_id and om.user_id = auth.uid()
  where om.role in ('owner', 'admin')
     or (om.role = 'editor' and p_permiso in
           ('view', 'view_costs', 'edit_budget', 'edit_plan', 'record_progress', 'issue_certificates'))
     or (om.role = 'viewer' and p_permiso in ('view', 'view_costs'))
  union
  select pm.project_id
  from public.project_members pm
  join public.organization_members om
    on om.organization_id = pm.organization_id and om.user_id = pm.user_id and om.role = 'member'
  where pm.user_id = auth.uid()
    and public.obra_permiso_efectivo(pm.role, pm.can_view_costs, pm.can_edit_budget,
                                     pm.can_record_progress, pm.can_issue_certificates, p_permiso)
$$;

create or replace function public.obra_puede(p_project_id uuid, p_permiso text)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_project_id in (select public.obras_con_permiso(p_permiso))
$$;

create or replace function public.obra_exigir(p_project_id uuid, p_permiso text)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.obra_puede(p_project_id, p_permiso) then
    raise exception 'Sin permiso para esta acción en esta obra' using errcode = '42501';
  end if;
end $$;

revoke all on function public.obra_permiso_efectivo(text, boolean, boolean, boolean, boolean, text) from public, anon;
revoke all on function public.obras_con_permiso(text) from public, anon;
revoke all on function public.obra_puede(uuid, text) from public, anon;
revoke all on function public.obra_exigir(uuid, text) from public, anon, authenticated;
grant execute on function public.obra_permiso_efectivo(text, boolean, boolean, boolean, boolean, text) to authenticated;
grant execute on function public.obras_con_permiso(text) to authenticated;
grant execute on function public.obra_puede(uuid, text) to authenticated;

-- ── 4. Políticas de project_members ──────────────────────────────────────────
alter table public.project_members enable row level security;
revoke all on table public.project_members from anon;
grant select, insert, update, delete on table public.project_members to authenticated;

create policy project_members_select on public.project_members for select to authenticated
  using (user_id = auth.uid() or public.obra_puede(project_id, 'view'));

-- owner/admin gestionan todo; el jefe de la obra, solo personal y lectores, y no puede
-- dar «ver costos» si él no los ve.
create policy project_members_insert on public.project_members for insert to authenticated
  with check (
    public.is_org_admin(organization_id)
    or (public.obra_puede(project_id, 'manage_team') and role in ('personal', 'lector')
        and (can_view_costs is not true or public.obra_puede(project_id, 'view_costs'))));
create policy project_members_update on public.project_members for update to authenticated
  using (public.is_org_admin(organization_id)
         or (public.obra_puede(project_id, 'manage_team') and role in ('personal', 'lector')))
  with check (
    public.is_org_admin(organization_id)
    or (public.obra_puede(project_id, 'manage_team') and role in ('personal', 'lector')
        and (can_view_costs is not true or public.obra_puede(project_id, 'view_costs'))));
create policy project_members_delete on public.project_members for delete to authenticated
  using (public.is_org_admin(organization_id)
         or (public.obra_puede(project_id, 'manage_team') and role in ('personal', 'lector')));

-- ── 5. Políticas por obra en las tablas de obra ──────────────────────────────
-- Restrictivas: se suman (AND) a las de empresa. Lectura según el nivel de cada tabla; escritura
-- directa con edit_budget. Las tablas que solo se escriben por funciones no tienen escritura directa.
-- Las tablas del motor de precios pueden faltar en algunas bases de prueba: se saltean.
do $$
declare
  r record;
  v_obra text;
begin
  for r in select * from (values
    -- tabla,                          lectura,                                                        escritura directa
    ('projects',                      'id in (select public.obras_con_permiso(''view''))',              'id in (select public.obras_con_permiso(''edit_budget''))'),
    ('project_plans',                 'project_id in (select public.obras_con_permiso(''view''))',      null),
    ('project_tasks',                 'project_id in (select public.obras_con_permiso(''view''))',      null),
    ('project_task_dependencies',     'project_id in (select public.obras_con_permiso(''view''))',      null),
    ('project_plan_exclusions',       'project_id in (select public.obras_con_permiso(''view''))',      null),
    ('progress_entries',              'project_id in (select public.obras_con_permiso(''view''))',      null),
    ('task_progress_entries',         'project_id in (select public.obras_con_permiso(''view''))',      null),
    ('project_computations',          'project_id in (select public.obras_con_permiso(''view''))',      'project_id in (select public.obras_con_permiso(''edit_budget''))'),
    ('computation_items',             'exists (select 1 from public.project_computations pc where pc.id = computation_id)',
                                      'exists (select 1 from public.project_computations pc where pc.id = computation_id and pc.project_id in (select public.obras_con_permiso(''edit_budget'')))'),
    ('budget_items',                  'project_id in (select public.obras_con_permiso(''view_costs''))', 'project_id in (select public.obras_con_permiso(''edit_budget''))'),
    ('budget_versions',               'project_id in (select public.obras_con_permiso(''view_costs''))', 'project_id in (select public.obras_con_permiso(''edit_budget''))'),
    ('budget_cost_snapshots',         'project_id in (select public.obras_con_permiso(''view_costs''))', 'project_id in (select public.obras_con_permiso(''edit_budget''))'),
    ('budget_cost_snapshot_prices',   'project_id in (select public.obras_con_permiso(''view_costs''))', null),
    ('project_price_overrides',       'project_id in (select public.obras_con_permiso(''view_costs''))', 'project_id in (select public.obras_con_permiso(''edit_budget''))'),
    ('project_task_allocations',      'project_id in (select public.obras_con_permiso(''view_costs''))', null),
    ('project_baselines',             'project_id in (select public.obras_con_permiso(''view_costs''))', null),
    ('project_baseline_items',        'exists (select 1 from public.project_baselines b where b.id = baseline_id)', null),
    ('project_baseline_tasks',        'exists (select 1 from public.project_baselines b where b.id = baseline_id)', null),
    ('project_baseline_allocations',  'exists (select 1 from public.project_baselines b where b.id = baseline_id)', null),
    ('project_certificates',          'project_id in (select public.obras_con_permiso(''view_costs'')) or project_id in (select public.obras_con_permiso(''issue_certificates''))', null),
    ('project_certificate_items',     'exists (select 1 from public.project_certificates c where c.id = certificate_id)', null)
  ) as t(tabla, lectura, escritura)
  loop
    if to_regclass('public.' || r.tabla) is null then
      raise notice 'permisos por obra: % no existe, se saltea', r.tabla;
      continue;
    end if;
    execute format('create policy %I on public.%I as restrictive for select to authenticated using (%s)',
                   r.tabla || '_obra_lectura', r.tabla, r.lectura);
    if r.escritura is not null then
      -- Una obra nueva todavía no está en obras_con_permiso: el alta de obras sigue con las políticas de empresa.
      if r.tabla <> 'projects' then
        execute format('create policy %I on public.%I as restrictive for insert to authenticated with check (%s)',
                       r.tabla || '_obra_alta', r.tabla, r.escritura);
      end if;
      execute format('create policy %I on public.%I as restrictive for update to authenticated using (%s) with check (%s)',
                     r.tabla || '_obra_cambio', r.tabla, r.escritura, r.escritura);
      execute format('create policy %I on public.%I as restrictive for delete to authenticated using (%s)',
                     r.tabla || '_obra_baja', r.tabla, r.escritura);
    end if;
  end loop;
end $$;

-- Crear y borrar obras: solo owner, admin y editor (anterior). Explícito para no depender de las
-- políticas permisivas de projects, que cambiaron entre versiones.
create policy projects_alta_por_rol on public.projects as restrictive for insert to authenticated
  with check (public.is_org_member_with_role(organization_id, array['owner', 'admin', 'editor']));
create policy projects_baja_por_rol on public.projects as restrictive for delete to authenticated
  using (public.is_org_member_with_role(organization_id, array['owner', 'admin', 'editor']));

-- Permisivas para 'member': lo que hoy solo pueden owner/admin/editor, por obra.
-- (Las restrictivas de arriba ya exigen edit_budget en la obra.)
do $$
declare r record;
begin
  for r in select * from (values
    ('projects',                'update', 'public.is_org_member(organization_id)'),
    ('project_computations',    'insert', 'public.is_org_member(organization_id)'),
    ('project_computations',    'update', 'public.is_org_member(organization_id)'),
    ('project_computations',    'delete', 'public.is_org_member(organization_id)'),
    ('computation_items',       'insert', 'exists (select 1 from public.project_computations pc where pc.id = computation_id)'),
    ('computation_items',       'update', 'exists (select 1 from public.project_computations pc where pc.id = computation_id)'),
    ('computation_items',       'delete', 'exists (select 1 from public.project_computations pc where pc.id = computation_id)'),
    ('budget_items',            'insert', 'public.is_org_member(organization_id)'),
    ('budget_items',            'update', 'public.is_org_member(organization_id)'),
    ('budget_items',            'delete', 'public.is_org_member(organization_id)'),
    ('budget_versions',         'insert', 'public.is_org_member(organization_id)'),
    ('project_price_overrides', 'insert', 'public.is_org_member(organization_id)')
  ) as t(tabla, cmd, expr)
  loop
    if to_regclass('public.' || r.tabla) is null then continue; end if;
    if r.cmd = 'insert' then
      execute format('create policy %I on public.%I for insert to authenticated with check (%s)',
                     r.tabla || '_miembro_obra_' || r.cmd, r.tabla, r.expr);
    elsif r.cmd = 'update' then
      execute format('create policy %I on public.%I for update to authenticated using (%s) with check (%s)',
                     r.tabla || '_miembro_obra_' || r.cmd, r.tabla, r.expr, r.expr);
    else
      execute format('create policy %I on public.%I for delete to authenticated using (%s)',
                     r.tabla || '_miembro_obra_' || r.cmd, r.tabla, r.expr);
    end if;
  end loop;
end $$;

-- ── 6. Funciones de planificación, avance y certificados: control por obra ───
-- create_project_baseline: control por obra
CREATE OR REPLACE FUNCTION public.create_project_baseline(p_project_id uuid, p_name text, p_engine_version text, p_schedule_params jsonb, p_dependencies jsonb, p_items jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid; v_id uuid; v_number integer; v_bad integer;
begin
  select organization_id into v_org from public.projects where id = p_project_id for update;
  if v_org is null then raise exception 'Obra inexistente' using errcode = 'P0002'; end if;
  perform public.obra_exigir(p_project_id, 'edit_plan');

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La línea base necesita al menos un ítem' using errcode = '22023';
  end if;

  drop table if exists pg_temp._bl;
  create temp table _bl on commit drop as
    select (row_number() over ())::integer as ord, r.*
    from jsonb_to_recordset(p_items) as r(
      budget_item_id uuid, task_id uuid, rubro text, description text, unit text,
      quantity numeric, unit_cost numeric, total_cost numeric,
      start_date date, end_date date, duration_days integer, daily_yield numeric, crews integer);

  -- Mismo conjunto de ítems y mismas cantidades que el presupuesto actual.
  select count(*) into v_bad from (
    select b.id, b.quantity from public.budget_items b where b.project_id = p_project_id
    except
    select t.budget_item_id, t.quantity from _bl t
  ) x;
  if v_bad > 0 or (select count(*) from _bl) <> (select count(distinct budget_item_id) from _bl)
     or (select count(*) from _bl) <> (select count(*) from public.budget_items where project_id = p_project_id) then
    raise exception 'La línea base no coincide con el presupuesto actual; volvé a calcularla' using errcode = '40001';
  end if;

  if exists (select 1 from _bl where description is null or start_date is null or end_date is null
             or end_date < start_date or duration_days is null or duration_days < 0
             or unit_cost is null or unit_cost < 0 or total_cost is null
             or abs(total_cost - round(quantity * unit_cost, 2)) > 0.01) then
    raise exception 'Hay ítems con fechas o importes inválidos' using errcode = '22023';
  end if;

  select coalesce(max(number), 0) + 1 into v_number from public.project_baselines where project_id = p_project_id;

  insert into public.project_baselines (organization_id, project_id, number, name, engine_version,
      total_cost, schedule_start, schedule_end, schedule_params, dependencies_snapshot)
  select v_org, p_project_id, v_number, coalesce(nullif(btrim(p_name), ''), 'Línea base ' || v_number), p_engine_version,
      round(sum(total_cost), 2), min(start_date), max(end_date), coalesce(p_schedule_params, '{}'::jsonb), coalesce(p_dependencies, '[]'::jsonb)
  from _bl
  returning id into v_id;

  insert into public.project_baseline_items (baseline_id, organization_id, source_budget_item_id, task_id, rubro,
      description, unit, quantity, unit_cost, total_cost, start_date, end_date, duration_days, daily_yield, crews, sort_order)
  select v_id, v_org, budget_item_id, task_id, rubro, description, unit, quantity, unit_cost, round(total_cost, 2),
      start_date, end_date, duration_days, daily_yield, crews, ord
  from _bl;

  return v_id;
end $function$;

-- create_project_baseline_from_plan: control por obra
CREATE OR REPLACE FUNCTION public.create_project_baseline_from_plan(p_project_id uuid, p_name text, p_engine_version text, p_expected_revision integer, p_schedule_params jsonb, p_items jsonb, p_tasks jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid; v_rev integer; v_id uuid; v_number integer; v_bad integer;
begin
  select organization_id into v_org from public.projects where id = p_project_id for update;
  if v_org is null then raise exception 'Obra inexistente' using errcode = 'P0002'; end if;
  perform public.obra_exigir(p_project_id, 'edit_plan');

  select revision into v_rev from public.project_plans where project_id = p_project_id;
  if v_rev is null then raise exception 'La obra no tiene plan de tareas' using errcode = '22023'; end if;
  if v_rev is distinct from p_expected_revision then
    raise exception 'El plan cambió desde que lo abriste; volvé a calcular la línea base' using errcode = '40001';
  end if;

  select count(*) into v_bad from public.budget_items b
  where b.project_id = p_project_id
    and not exists (select 1 from public.project_task_allocations a where a.budget_item_id = b.id)
    and not exists (select 1 from public.project_plan_exclusions e where e.budget_item_id = b.id);
  if v_bad > 0 then
    raise exception 'Hay % ítem(s) sin planificar: asignalos a tareas o sacalos del plan', v_bad using errcode = '22023';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0
     or p_tasks is null or jsonb_typeof(p_tasks) <> 'array' then
    raise exception 'La línea base necesita ítems y tareas' using errcode = '22023';
  end if;

  drop table if exists pg_temp._bi, pg_temp._bt;
  create temp table _bi on commit drop as
    select (row_number() over ())::integer as ord, r.*
    from jsonb_to_recordset(p_items) as r(
      budget_item_id uuid, task_id uuid, rubro text, description text, unit text,
      quantity numeric, unit_cost numeric, total_cost numeric, daily_yield numeric, crews integer);
  create temp table _bt on commit drop as
    select * from jsonb_to_recordset(p_tasks) as r(task_id uuid, start_date date, end_date date, duration_days integer);

  -- Mismos ítems y cantidades que el presupuesto.
  select count(*) into v_bad from (
    select b.id, b.quantity from public.budget_items b where b.project_id = p_project_id
    except
    select t.budget_item_id, t.quantity from _bi t
  ) x;
  if v_bad > 0 or (select count(*) from _bi) <> (select count(distinct budget_item_id) from _bi)
     or (select count(*) from _bi) <> (select count(*) from public.budget_items where project_id = p_project_id) then
    raise exception 'La línea base no coincide con el presupuesto actual; volvé a calcularla' using errcode = '40001';
  end if;
  if exists (select 1 from _bi where description is null or unit_cost is null or unit_cost < 0 or total_cost is null
             or abs(total_cost - round(quantity * unit_cost, 2)) > 0.01) then
    raise exception 'Hay ítems con importes inválidos' using errcode = '22023';
  end if;

  -- Mismas tareas que el plan, con fechas válidas.
  if (select count(*) from _bt) <> (select count(distinct task_id) from _bt)
     or (select count(*) from _bt) <> (select count(*) from public.project_tasks where project_id = p_project_id)
     or exists (select 1 from _bt t where not exists (select 1 from public.project_tasks x where x.id = t.task_id and x.project_id = p_project_id)) then
    raise exception 'Las tareas no coinciden con el plan; volvé a calcular la línea base' using errcode = '40001';
  end if;
  if exists (select 1 from _bt t join public.project_tasks x on x.id = t.task_id
             where t.start_date is null or t.end_date is null or t.end_date < t.start_date
                or t.duration_days is null or t.duration_days < 0
                or (x.kind = 'milestone' and (t.duration_days <> 0 or t.end_date <> t.start_date))) then
    raise exception 'Hay tareas con fechas inválidas' using errcode = '22023';
  end if;
  if not exists (select 1 from _bt) then
    raise exception 'El plan no tiene tareas' using errcode = '22023';
  end if;

  select coalesce(max(number), 0) + 1 into v_number from public.project_baselines where project_id = p_project_id;

  insert into public.project_baselines (organization_id, project_id, number, name, engine_version, total_cost,
      schedule_start, schedule_end, schedule_params, dependencies_snapshot, plan_revision)
  values (v_org, p_project_id, v_number, coalesce(nullif(btrim(p_name), ''), 'Línea base ' || v_number), p_engine_version,
      (select round(sum(round(total_cost, 2)), 2) from _bi),
      (select min(start_date) from _bt), (select max(end_date) from _bt),
      coalesce(p_schedule_params, '{}'::jsonb),
      coalesce((select jsonb_agg(jsonb_build_object('predecessor_id', predecessor_id, 'successor_id', successor_id,
                                                    'link_type', link_type, 'lag_days', lag_days) order by predecessor_id, successor_id)
                from public.project_task_dependencies where project_id = p_project_id), '[]'::jsonb),
      v_rev)
  returning id into v_id;

  insert into public.project_baseline_tasks (baseline_id, organization_id, source_task_id, name, kind, rubro, sector, sort_order,
      start_date, end_date, duration_days, calendar, work_quantity, work_unit, daily_yield, crews)
  select v_id, v_org, x.id, x.name, x.kind, x.rubro, x.sector, x.sort_order, t.start_date, t.end_date, t.duration_days,
      x.calendar, x.work_quantity, x.work_unit, x.daily_yield, x.crews
  from _bt t join public.project_tasks x on x.id = t.task_id;

  insert into public.project_baseline_allocations (baseline_id, organization_id, source_task_id, source_budget_item_id, cost_weight, allocated_quantity)
  select v_id, v_org, task_id, budget_item_id, cost_weight, allocated_quantity
  from public.project_task_allocations where project_id = p_project_id;

  -- Fechas del ítem: resumen de sus tareas. Excluidos: sin fechas.
  insert into public.project_baseline_items (baseline_id, organization_id, source_budget_item_id, task_id, rubro,
      description, unit, quantity, unit_cost, total_cost, start_date, end_date, duration_days, daily_yield, crews,
      sort_order, schedule_status)
  select v_id, v_org, i.budget_item_id, i.task_id, i.rubro, i.description, i.unit, i.quantity, i.unit_cost, round(i.total_cost, 2),
      s.start_date, s.end_date, case when s.start_date is not null then s.end_date - s.start_date + 1 end,
      i.daily_yield, i.crews, i.ord,
      case when e.budget_item_id is not null then 'excluded' else 'planned' end
  from _bi i
  left join public.project_plan_exclusions e on e.budget_item_id = i.budget_item_id
  left join lateral (
    select min(t.start_date) as start_date, max(t.end_date) as end_date
    from public.project_task_allocations a join _bt t on t.task_id = a.task_id
    where a.budget_item_id = i.budget_item_id
  ) s on true;

  return v_id;
end $function$;

-- save_project_plan: control por obra
CREATE OR REPLACE FUNCTION public.save_project_plan(p_project_id uuid, p_expected_revision integer, p_tasks jsonb, p_allocations jsonb, p_dependencies jsonb, p_exclusions jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid; v_rev integer; v_bad text; v_n integer;
begin
  select organization_id into v_org from public.projects where id = p_project_id for update;
  if v_org is null then raise exception 'Obra inexistente' using errcode = 'P0002'; end if;
  perform public.obra_exigir(p_project_id, 'edit_plan');

  select revision into v_rev from public.project_plans where project_id = p_project_id;
  if v_rev is distinct from p_expected_revision then
    raise exception 'El plan cambió desde que lo abriste (revisión %); volvé a cargarlo', coalesce(v_rev, 0) using errcode = '40001';
  end if;

  if p_tasks is null or jsonb_typeof(p_tasks) <> 'array' then
    raise exception 'Faltan las tareas del plan' using errcode = '22023';
  end if;

  drop table if exists pg_temp._pt, pg_temp._pa, pg_temp._pd, pg_temp._pe;
  create temp table _pt on commit drop as
    select (row_number() over ())::integer as ord, r.*
    from jsonb_to_recordset(p_tasks) as r(
      id uuid, name text, kind text, rubro text, sector text, sort_order integer, duration_mode text,
      duration_days integer, calendar text, work_quantity numeric, work_unit text, daily_yield numeric,
      crews integer, start_not_before date, template_key text);
  create temp table _pa on commit drop as
    select * from jsonb_to_recordset(coalesce(p_allocations, '[]'::jsonb)) as r(
      task_id uuid, budget_item_id uuid, cost_weight numeric, allocated_quantity numeric);
  create temp table _pd on commit drop as
    select * from jsonb_to_recordset(coalesce(p_dependencies, '[]'::jsonb)) as r(
      predecessor_id uuid, successor_id uuid, link_type text, lag_days integer);
  create temp table _pe on commit drop as
    select * from jsonb_to_recordset(coalesce(p_exclusions, '[]'::jsonb)) as r(budget_item_id uuid, reason text);

  if exists (select 1 from _pt where id is null) or (select count(*) from _pt) <> (select count(distinct id) from _pt) then
    raise exception 'Cada tarea necesita un identificador único' using errcode = '22023';
  end if;
  if exists (select 1 from _pt t join public.project_tasks x on x.id = t.id where x.project_id <> p_project_id) then
    raise exception 'Hay tareas que pertenecen a otra obra' using errcode = '42501';
  end if;

  -- No se borra una tarea con avance cargado.
  select string_agg(x.name, ', ') into v_bad
  from public.project_tasks x
  where x.project_id = p_project_id and not exists (select 1 from _pt t where t.id = x.id)
    and exists (select 1 from public.task_progress_entries e where e.task_id = x.id);
  if v_bad is not null then
    raise exception 'No se puede quitar una tarea con avance cargado: %', v_bad using errcode = '22023';
  end if;

  -- Asignaciones y exclusiones: ítems de esta obra, tareas del plan, sin repetir.
  if exists (select 1 from _pa where task_id is null or budget_item_id is null or cost_weight is null)
     or (select count(*) from _pa) <> (select count(distinct (task_id, budget_item_id)) from _pa) then
    raise exception 'Hay asignaciones incompletas o repetidas' using errcode = '22023';
  end if;
  if exists (select 1 from _pa a where not exists (select 1 from _pt t where t.id = a.task_id)) then
    raise exception 'Hay asignaciones a tareas que no están en el plan' using errcode = '22023';
  end if;
  if exists (select 1 from (select budget_item_id from _pa union all select budget_item_id from _pe) i
             where not exists (select 1 from public.budget_items b where b.id = i.budget_item_id and b.project_id = p_project_id)) then
    raise exception 'Hay ítems que no son del presupuesto de esta obra' using errcode = '42501';
  end if;
  if exists (select 1 from _pa a join _pt t on t.id = a.task_id where t.kind <> 'work') then
    raise exception 'Las esperas y los hitos no llevan costo: no se les asignan ítems' using errcode = '22023';
  end if;
  if exists (select 1 from _pa a join _pe e on e.budget_item_id = a.budget_item_id) then
    raise exception 'Un ítem excluido del plan no puede estar asignado a tareas' using errcode = '22023';
  end if;
  if (select count(*) from _pe) <> (select count(distinct budget_item_id) from _pe) then
    raise exception 'Hay exclusiones repetidas' using errcode = '22023';
  end if;
  select count(*) into v_n from (
    select budget_item_id from _pa group by budget_item_id having abs(sum(cost_weight) - 100) > 0.01
  ) x;
  if v_n > 0 then
    raise exception 'Los pesos de % ítem(s) no suman 100 %%', v_n using errcode = '22023';
  end if;

  -- Vínculos entre tareas del plan, sin ciclos.
  if exists (select 1 from _pd d where not exists (select 1 from _pt t where t.id = d.predecessor_id)
                                   or not exists (select 1 from _pt t where t.id = d.successor_id)) then
    raise exception 'Hay vínculos con tareas que no están en el plan' using errcode = '22023';
  end if;
  -- Orden topológico por capas: si quedan tareas sin poder ordenar, hay un ciclo.
  drop table if exists pg_temp._pn;
  create temp table _pn on commit drop as select id from _pt;
  loop
    delete from _pn n where not exists (
      select 1 from _pd d join _pn m on m.id = d.predecessor_id where d.successor_id = n.id);
    exit when not found;
  end loop;
  if exists (select 1 from _pn) then
    raise exception 'Los vínculos forman un ciclo' using errcode = '22023';
  end if;

  -- Reemplazo del plan.
  delete from public.project_tasks x where x.project_id = p_project_id and not exists (select 1 from _pt t where t.id = x.id);
  delete from public.project_task_allocations where project_id = p_project_id;
  delete from public.project_task_dependencies where project_id = p_project_id;
  delete from public.project_plan_exclusions where project_id = p_project_id;

  insert into public.project_tasks as x (id, organization_id, project_id, name, kind, rubro, sector, sort_order,
      duration_mode, duration_days, calendar, work_quantity, work_unit, daily_yield, crews, start_not_before, template_key)
  select id, v_org, p_project_id, btrim(name), coalesce(kind, 'work'), rubro, nullif(btrim(sector), ''), coalesce(sort_order, ord),
      coalesce(duration_mode, 'yield'), duration_days, coalesce(calendar, 'working'), work_quantity, work_unit, daily_yield,
      coalesce(crews, 1), start_not_before, template_key
  from _pt
  on conflict (id) do update set
    name = excluded.name, kind = excluded.kind, rubro = excluded.rubro, sector = excluded.sector,
    sort_order = excluded.sort_order, duration_mode = excluded.duration_mode, duration_days = excluded.duration_days,
    calendar = excluded.calendar, work_quantity = excluded.work_quantity, work_unit = excluded.work_unit,
    daily_yield = excluded.daily_yield, crews = excluded.crews, start_not_before = excluded.start_not_before,
    template_key = excluded.template_key, updated_at = now()
  where x.project_id = p_project_id;

  insert into public.project_task_allocations (organization_id, project_id, task_id, budget_item_id, cost_weight, allocated_quantity)
  select v_org, p_project_id, task_id, budget_item_id, round(cost_weight, 4), allocated_quantity from _pa;
  insert into public.project_task_dependencies (organization_id, project_id, predecessor_id, successor_id, link_type, lag_days)
  select v_org, p_project_id, predecessor_id, successor_id, coalesce(link_type, 'FC'), coalesce(lag_days, 0) from _pd;
  insert into public.project_plan_exclusions (organization_id, project_id, budget_item_id, reason)
  select v_org, p_project_id, budget_item_id, nullif(btrim(reason), '') from _pe;

  insert into public.project_plans (project_id, organization_id, revision, updated_at, updated_by)
  values (p_project_id, v_org, 1, now(), auth.uid())
  on conflict (project_id) do update set revision = project_plans.revision + 1, updated_at = now(), updated_by = auth.uid()
  returning revision into v_rev;
  return v_rev;
end $function$;

-- issue_certificate: control por obra
CREATE OR REPLACE FUNCTION public.issue_certificate(p_project_id uuid, p_period_start date, p_period_end date, p_idempotency_key uuid, p_additional_prices jsonb DEFAULT '{}'::jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_org uuid; v_id uuid; v_number integer; v_baseline uuid; v_last_end date;
begin
  select organization_id into v_org from public.projects where id = p_project_id for update;
  if v_org is null then raise exception 'Obra inexistente' using errcode = 'P0002'; end if;
  perform public.obra_exigir(p_project_id, 'issue_certificates');

  select id into v_id from public.project_certificates where project_id = p_project_id and idempotency_key = p_idempotency_key;
  if v_id is not null then return v_id; end if;

  select id into v_baseline from public.project_baselines where project_id = p_project_id order by number desc limit 1;
  if v_baseline is null then
    raise exception 'Fijá la línea base de la obra antes de certificar' using errcode = '22023';
  end if;
  if p_period_start is null or p_period_end is null or p_period_end < p_period_start then
    raise exception 'Período inválido' using errcode = '22023';
  end if;
  if p_period_end > public.obra_hoy() then
    raise exception 'El período no puede terminar en el futuro' using errcode = '22023';
  end if;
  select max(period_end) into v_last_end from public.project_certificates where project_id = p_project_id and status <> 'voided';
  if v_last_end is not null and p_period_start <= v_last_end then
    raise exception 'El período tiene que empezar después del %', to_char(v_last_end, 'DD/MM/YYYY') using errcode = '22023';
  end if;

  drop table if exists pg_temp._cl;
  create temp table _cl on commit drop as
    select * from public.certificate_lines(p_project_id, p_period_end, coalesce(p_additional_prices, '{}'::jsonb));
  if exists (select 1 from _cl where is_additional and unit_price is null and cumulative_percent > 0) then
    raise exception 'Falta el precio de un ítem adicional con avance' using errcode = '22023';
  end if;
  delete from _cl where is_additional and unit_price is null;

  select coalesce(max(number), 0) + 1 into v_number from public.project_certificates where project_id = p_project_id;

  insert into public.project_certificates (organization_id, project_id, number, period_start, period_end, baseline_id,
      contract_total, additional_total, previous_amount, cumulative_amount, period_amount, calc_version, idempotency_key)
  select v_org, p_project_id, v_number, p_period_start, p_period_end, v_baseline,
      coalesce(sum(total_amount) filter (where not is_additional), 0),
      coalesce(sum(total_amount) filter (where is_additional), 0),
      coalesce(sum(previous_amount), 0), coalesce(sum(cumulative_amount), 0),
      coalesce(sum(cumulative_amount), 0) - coalesce(sum(previous_amount), 0),
      'cert-v1', p_idempotency_key
  from _cl
  returning id into v_id;

  insert into public.project_certificate_items (certificate_id, organization_id, baseline_item_id, source_budget_item_id,
      is_additional, rubro, description, unit, quantity, unit_price, total_amount, previous_percent, cumulative_percent,
      period_percent, previous_amount, cumulative_amount, period_amount, sort_order)
  select v_id, v_org, baseline_item_id, source_budget_item_id, is_additional, rubro, description, unit, quantity, unit_price,
      total_amount, previous_percent, cumulative_percent, cumulative_percent - previous_percent,
      previous_amount, cumulative_amount, cumulative_amount - previous_amount, sort_order
  from _cl;

  return v_id;
end $function$;

-- record_progress: control por obra
CREATE OR REPLACE FUNCTION public.record_progress(p_budget_item_id uuid, p_measured_on date, p_method text, p_value numeric, p_note text DEFAULT NULL::text, p_supersedes uuid DEFAULT NULL::uuid, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_item record; v_pct numeric; v_id uuid; v_cache numeric; v_old record;
begin
  select b.id, b.project_id, b.organization_id, b.quantity into v_item
  from public.budget_items b where b.id = p_budget_item_id for update;
  if v_item.id is null then raise exception 'Ítem inexistente' using errcode = 'P0002'; end if;
  perform public.obra_exigir(v_item.project_id, 'record_progress');

  if p_measured_on is null or p_measured_on > public.obra_hoy() then
    raise exception 'La fecha de medición no puede ser futura' using errcode = '22023';
  end if;
  if p_value is null or p_value < 0 then
    raise exception 'El avance no puede ser negativo' using errcode = '22023';
  end if;
  if p_method = 'percent' then
    if p_value > 100 then raise exception 'El avance no puede superar el 100 %%' using errcode = '22023'; end if;
    v_pct := round(p_value, 4);
  elsif p_method = 'quantity' then
    if coalesce(v_item.quantity, 0) <= 0 then
      raise exception 'El ítem no tiene cantidad presupuestada: cargá el avance en %%' using errcode = '22023';
    end if;
    v_pct := least(100, round(p_value / v_item.quantity * 100, 4));
  else
    raise exception 'Método de medición desconocido' using errcode = '22023';
  end if;

  if p_supersedes is not null then
    select * into v_old from public.progress_entries where id = p_supersedes;
    if v_old.id is null or v_old.budget_item_id <> p_budget_item_id then
      raise exception 'La medición a corregir no es de este ítem' using errcode = '22023';
    end if;
    if exists (select 1 from public.progress_entries where supersedes_entry_id = p_supersedes) then
      raise exception 'Esa medición ya fue corregida' using errcode = '22023';
    end if;
    if p_reason is null or btrim(p_reason) = '' then
      raise exception 'Indicá el motivo de la corrección' using errcode = '22023';
    end if;
  end if;

  insert into public.progress_entries (organization_id, project_id, budget_item_id, item_description, measured_on,
      method, quantity_done, budget_quantity, cumulative_percent, supersedes_entry_id, correction_reason, note)
  select v_item.organization_id, v_item.project_id, v_item.id,
      (select coalesce(t.name, '') from public.tasks t join public.budget_items b on b.task_id = t.id where b.id = v_item.id),
      p_measured_on, p_method, case when p_method = 'quantity' then p_value end, v_item.quantity, v_pct,
      p_supersedes, nullif(btrim(p_reason), ''), nullif(btrim(p_note), '')
  returning id into v_id;

  select coalesce((select cumulative_percent from public.progress_at(v_item.project_id, public.obra_hoy()) where budget_item_id = v_item.id), 0)
    into v_cache;
  update public.budget_items set progress = v_cache where id = v_item.id;

  return jsonb_build_object('entry_id', v_id, 'cumulative_percent', v_pct, 'progress', v_cache);
end $function$;

-- record_task_progress: control por obra
CREATE OR REPLACE FUNCTION public.record_task_progress(p_task_id uuid, p_measured_on date, p_method text, p_value numeric, p_note text DEFAULT NULL::text, p_supersedes uuid DEFAULT NULL::uuid, p_reason text DEFAULT NULL::text, p_sync_items boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_task record; v_pct numeric; v_id uuid; v_old record; v_synced integer := 0; r record; d date;
begin
  select t.id, t.project_id, t.organization_id, t.name, t.kind, t.work_quantity into v_task
  from public.project_tasks t where t.id = p_task_id for update;
  if v_task.id is null then raise exception 'Tarea inexistente' using errcode = 'P0002'; end if;
  perform public.obra_exigir(v_task.project_id, 'record_progress');

  if p_measured_on is null or p_measured_on > public.obra_hoy() then
    raise exception 'La fecha de medición no puede ser futura' using errcode = '22023';
  end if;
  if p_value is null or p_value < 0 then
    raise exception 'El avance no puede ser negativo' using errcode = '22023';
  end if;
  if p_method = 'percent' then
    if p_value > 100 then raise exception 'El avance no puede superar el 100 %%' using errcode = '22023'; end if;
    v_pct := round(p_value, 4);
  elsif p_method = 'quantity' then
    if coalesce(v_task.work_quantity, 0) <= 0 then
      raise exception 'La tarea no tiene cantidad de trabajo: cargá el avance en %%' using errcode = '22023';
    end if;
    v_pct := least(100, round(p_value / v_task.work_quantity * 100, 4));
  else
    raise exception 'Método de medición desconocido' using errcode = '22023';
  end if;
  if v_task.kind = 'milestone' and v_pct not in (0, 100) then
    raise exception 'Un hito está cumplido (100 %%) o no (0 %%)' using errcode = '22023';
  end if;

  if p_supersedes is not null then
    select * into v_old from public.task_progress_entries where id = p_supersedes;
    if v_old.id is null or v_old.task_id <> p_task_id then
      raise exception 'La medición a corregir no es de esta tarea' using errcode = '22023';
    end if;
    if exists (select 1 from public.task_progress_entries where supersedes_entry_id = p_supersedes) then
      raise exception 'Esa medición ya fue corregida' using errcode = '22023';
    end if;
    if p_reason is null or btrim(p_reason) = '' then
      raise exception 'Indicá el motivo de la corrección' using errcode = '22023';
    end if;
  end if;

  insert into public.task_progress_entries (organization_id, project_id, task_id, task_name, measured_on, method,
      quantity_done, work_quantity, cumulative_percent, supersedes_entry_id, correction_reason, note)
  values (v_task.organization_id, v_task.project_id, v_task.id, v_task.name, p_measured_on, p_method,
      case when p_method = 'quantity' then p_value end, v_task.work_quantity, v_pct,
      p_supersedes, nullif(btrim(p_reason), ''), nullif(btrim(p_note), ''))
  returning id into v_id;

  if p_sync_items then
    -- Se rederiva en la fecha medida y en cada fecha posterior en que el ítem ya tenía medición,
    -- para que una carga retroactiva o una corrección no deje desfasada la historia del ítem.
    for d in
      select x.dt from (
        select p_measured_on as dt
        union
        select e.measured_on from public.progress_entries e
        where e.project_id = v_task.project_id and e.measured_on > p_measured_on
          and e.budget_item_id in (select budget_item_id from public.project_task_allocations where task_id = v_task.id)
      ) x order by x.dt
    loop
      for r in
        select ip.budget_item_id, ip.cumulative_percent as derived, cur.cumulative_percent as current_pct
        from public.item_progress_from_tasks(v_task.project_id, d) ip
        left join public.progress_at(v_task.project_id, d) cur on cur.budget_item_id = ip.budget_item_id
        where ip.budget_item_id in (select budget_item_id from public.project_task_allocations where task_id = v_task.id)
      loop
        if r.current_pct is distinct from r.derived then
          perform public.record_progress(r.budget_item_id, d, 'percent', least(100, r.derived),
            'Derivado del avance de tareas');
          v_synced := v_synced + 1;
        end if;
      end loop;
    end loop;
  end if;

  return jsonb_build_object('entry_id', v_id, 'cumulative_percent', v_pct, 'items_synced', v_synced);
end $function$;

-- rename_project_baseline: control por obra
CREATE OR REPLACE FUNCTION public.rename_project_baseline(p_baseline_id uuid, p_name text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_org uuid; v_project uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  select organization_id, project_id into v_org, v_project from public.project_baselines where id = p_baseline_id;
  if v_org is null then raise exception 'Línea base inexistente' using errcode = 'P0002'; end if;
  perform public.obra_exigir(v_project, 'edit_plan');
  if length(v_name) not between 1 and 200 then
    raise exception 'El nombre tiene que tener entre 1 y 200 caracteres' using errcode = '22023';
  end if;
  update public.project_baselines set name = v_name where id = p_baseline_id;
end $function$;

-- preview_certificate: control por obra
CREATE OR REPLACE FUNCTION public.preview_certificate(p_project_id uuid, p_period_end date, p_additional_prices jsonb DEFAULT '{}'::jsonb)
 RETURNS SETOF jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_org uuid;
begin
  select organization_id into v_org from public.projects where id = p_project_id;
  if v_org is null or not (public.obra_puede(p_project_id, 'view_costs') or public.obra_puede(p_project_id, 'issue_certificates')) then
    raise exception 'Sin acceso a esta obra' using errcode = '42501';
  end if;
  return query select to_jsonb(l) from public.certificate_lines(p_project_id, p_period_end, coalesce(p_additional_prices, '{}'::jsonb)) l;
end $function$;
