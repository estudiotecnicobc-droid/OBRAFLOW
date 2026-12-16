-- ============================================================================
-- Planificación: capa de tareas separada de los ítems del presupuesto.
-- Spec: docs/specs/planificacion-capa-de-tareas.md · Tests: supabase/tests/planificacion/20_capa_de_tareas.sql
--
-- Complementa a 20261214100000 (línea base, avance y certificados por ítem). Las dos
-- se aplican juntas en producción (decisión de Gonzalo, 15-dic-2026).
--
--  * La tarea es la unidad del cronograma; el ítem sigue siendo la unidad del contrato
--    y del certificado. Vínculo n:m tarea ↔ ítem con peso económico (cost_weight, %)
--    y, opcional, cantidad asignada.
--  * Un ítem del presupuesto está planificado (sus pesos suman 100 %), excluido del
--    plan (gastos generales, seguros) o pendiente de planificar.
--  * El plan se escribe entero con save_project_plan, que controla la revisión
--    (dos ediciones sobre la misma versión: la segunda se rechaza).
--  * La línea base fotografía también tareas y asignaciones.
--  * El avance se carga por tarea; el del ítem se deriva y se registra con record_progress.
-- Migración aditiva: no modifica ni borra datos existentes.
-- ============================================================================

-- ── 0. Claves compuestas ───────────────────────────────────────────────────
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'budget_items_id_project_org_key') then
    alter table public.budget_items add constraint budget_items_id_project_org_key unique (id, project_id, organization_id);
  end if;
end $$;

-- ── 1. Plan de la obra (revisión) ──────────────────────────────────────────
create table public.project_plans (
  project_id       uuid primary key,
  organization_id  uuid not null,
  revision         integer not null default 0 check (revision >= 0),
  updated_at       timestamptz not null default now(),
  updated_by       uuid,
  foreign key (project_id, organization_id) references public.projects (id, organization_id) on delete cascade
);
comment on table public.project_plans is
  'Revisión del plan de tareas de la obra. save_project_plan exige la revisión que el cliente leyó.';

-- ── 2. Tareas ──────────────────────────────────────────────────────────────
create table public.project_tasks (
  id               uuid primary key,
  organization_id  uuid not null,
  project_id       uuid not null,
  name             text not null check (length(btrim(name)) between 1 and 300),
  kind             text not null default 'work' check (kind in ('work', 'wait', 'milestone')),
  rubro            text,
  sector           text check (sector is null or length(sector) <= 120),
  sort_order       integer not null,
  duration_mode    text not null default 'yield' check (duration_mode in ('yield', 'manual')),
  duration_days    integer check (duration_days >= 0 and duration_days <= 3650),
  calendar         text not null default 'working' check (calendar in ('working', 'calendar')),
  work_quantity    numeric(14,4) check (work_quantity >= 0),
  work_unit        text,
  daily_yield      numeric(14,4) check (daily_yield > 0),
  crews            integer not null default 1 check (crews between 1 and 100),
  start_not_before date,
  template_key     text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (id, organization_id),
  unique (id, project_id, organization_id),
  foreign key (project_id, organization_id) references public.projects (id, organization_id) on delete cascade,
  check (kind = 'work' or duration_mode = 'manual'),
  check (kind <> 'milestone' or duration_days = 0),
  check (duration_mode <> 'manual' or duration_days is not null),
  check (duration_mode <> 'yield' or (work_quantity is not null and daily_yield is not null))
);
create index project_tasks_project_idx on public.project_tasks (project_id, sort_order);
comment on table public.project_tasks is
  'Tareas del cronograma. kind: work (ejecución), wait (espera: curado, trámite) o milestone (hito, 0 días). '
  'calendar: working (días hábiles de la obra) o calendar (días corridos).';

create table public.project_task_allocations (
  id                  uuid primary key default gen_random_uuid(),
  organization_id     uuid not null,
  project_id          uuid not null,
  task_id             uuid not null,
  budget_item_id      uuid not null,
  cost_weight         numeric(7,4) not null check (cost_weight > 0 and cost_weight <= 100),
  allocated_quantity  numeric(14,4) check (allocated_quantity >= 0),
  unique (task_id, budget_item_id),
  foreign key (task_id, project_id, organization_id) references public.project_tasks (id, project_id, organization_id) on delete cascade,
  foreign key (budget_item_id, project_id, organization_id) references public.budget_items (id, project_id, organization_id) on delete cascade
);
create index project_task_allocations_item_idx on public.project_task_allocations (budget_item_id);
comment on column public.project_task_allocations.cost_weight is
  'Porcentaje del costo del ítem que ejecuta la tarea. Por ítem planificado los pesos suman 100.';

create table public.project_plan_exclusions (
  organization_id  uuid not null,
  project_id       uuid not null,
  budget_item_id   uuid not null,
  reason           text check (reason is null or length(reason) <= 300),
  primary key (project_id, budget_item_id),
  foreign key (budget_item_id, project_id, organization_id) references public.budget_items (id, project_id, organization_id) on delete cascade
);
comment on table public.project_plan_exclusions is
  'Ítems con costo y sin tiempo (gastos generales, seguros, honorarios): fuera del cronograma.';

create table public.project_task_dependencies (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null,
  project_id       uuid not null,
  predecessor_id   uuid not null,
  successor_id     uuid not null,
  link_type        text not null default 'FC' check (link_type in ('FC', 'CC', 'FF', 'CF')),
  lag_days         integer not null default 0 check (lag_days between -3650 and 3650),
  unique (predecessor_id, successor_id),
  check (predecessor_id <> successor_id),
  foreign key (predecessor_id, project_id, organization_id) references public.project_tasks (id, project_id, organization_id) on delete cascade,
  foreign key (successor_id, project_id, organization_id) references public.project_tasks (id, project_id, organization_id) on delete cascade
);
create index project_task_dependencies_project_idx on public.project_task_dependencies (project_id);

-- ── 3. Avance por tarea ────────────────────────────────────────────────────
create table public.task_progress_entries (
  id                  uuid primary key default gen_random_uuid(),
  organization_id     uuid not null,
  project_id          uuid not null,
  task_id             uuid not null,  -- sin FK: la historia sobrevive si la tarea se reorganiza
  task_name           text,
  measured_on         date not null,
  recorded_at         timestamptz not null default now(),
  method              text not null check (method in ('percent', 'quantity')),
  quantity_done       numeric(14,4) check (quantity_done >= 0),
  work_quantity       numeric(14,4),
  cumulative_percent  numeric(7,4) not null check (cumulative_percent between 0 and 100),
  supersedes_entry_id uuid,
  correction_reason   text,
  note                text,
  created_by          uuid default auth.uid(),
  unique (id, organization_id),
  foreign key (project_id, organization_id) references public.projects (id, organization_id) on delete cascade,
  foreign key (supersedes_entry_id, organization_id) references public.task_progress_entries (id, organization_id) on delete cascade,
  check ((supersedes_entry_id is null) = (correction_reason is null)),
  check (method <> 'quantity' or quantity_done is not null)
);
create unique index task_progress_entries_supersede_once on public.task_progress_entries (supersedes_entry_id) where supersedes_entry_id is not null;
create index task_progress_entries_task_idx on public.task_progress_entries (project_id, task_id, measured_on desc, recorded_at desc);

create or replace function public.task_progress_at(p_project_id uuid, p_date date)
returns table (task_id uuid, cumulative_percent numeric, measured_on date)
language sql stable security invoker set search_path to 'public' as $$
  select distinct on (e.task_id) e.task_id, e.cumulative_percent, e.measured_on
  from public.task_progress_entries e
  where e.project_id = p_project_id
    and e.measured_on <= p_date
    and not exists (select 1 from public.task_progress_entries s where s.supersedes_entry_id = e.id)
  order by e.task_id, e.measured_on desc, e.recorded_at desc
$$;

-- ── 4. Línea base con tareas ───────────────────────────────────────────────
-- Los ítems excluidos del plan no tienen fechas: dejan de ser obligatorias.
alter table public.project_baseline_items alter column start_date drop not null;
alter table public.project_baseline_items alter column end_date drop not null;
alter table public.project_baseline_items alter column duration_days drop not null;
alter table public.project_baseline_items add column schedule_status text not null default 'planned'
  check (schedule_status in ('planned', 'excluded'));
alter table public.project_baseline_items add constraint project_baseline_items_planned_dates
  check (schedule_status = 'excluded' or (start_date is not null and end_date is not null));
alter table public.project_baselines add column plan_revision integer;

create table public.project_baseline_tasks (
  id               uuid primary key default gen_random_uuid(),
  baseline_id      uuid not null,
  organization_id  uuid not null,
  source_task_id   uuid not null,  -- referencia histórica, sin FK
  name             text not null,
  kind             text not null,
  rubro            text,
  sector           text,
  sort_order       integer not null,
  start_date       date not null,
  end_date         date not null check (end_date >= start_date),
  duration_days    integer not null check (duration_days >= 0),
  calendar         text not null,
  work_quantity    numeric(14,4),
  work_unit        text,
  daily_yield      numeric(14,4),
  crews            integer,
  unique (baseline_id, source_task_id),
  foreign key (baseline_id, organization_id) references public.project_baselines (id, organization_id) on delete cascade
);
create index project_baseline_tasks_baseline_idx on public.project_baseline_tasks (baseline_id, sort_order);

create table public.project_baseline_allocations (
  baseline_id            uuid not null,
  organization_id        uuid not null,
  source_task_id         uuid not null,
  source_budget_item_id  uuid not null,
  cost_weight            numeric(7,4) not null,
  allocated_quantity     numeric(14,4),
  primary key (baseline_id, source_task_id, source_budget_item_id),
  foreign key (baseline_id, organization_id) references public.project_baselines (id, organization_id) on delete cascade
);

-- Una obra con plan de tareas fija su línea base solo desde el plan.
create or replace function public.planificacion_exigir_baseline_de_plan() returns trigger
language plpgsql set search_path to 'public' as $$
begin
  if new.plan_revision is null and exists (select 1 from public.project_plans where project_id = new.project_id) then
    raise exception 'Esta obra tiene plan de tareas: fijá la línea base desde el plan' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger trg_exigir_baseline_de_plan before insert on public.project_baselines
  for each row execute function public.planificacion_exigir_baseline_de_plan();

-- ── 5. Inmutabilidad (amplía la función de 20261214100000) ─────────────────
create or replace function public.planificacion_bloquear_cambios() returns trigger
language plpgsql set search_path to 'public' as $$
declare v_parent_exists boolean;
begin
  if tg_op = 'DELETE' then
    -- Un IF por tabla: PL/pgSQL resuelve old.<columna> al ejecutar cada sentencia.
    if tg_table_name in ('project_baselines', 'progress_entries', 'project_certificates', 'task_progress_entries') then
      v_parent_exists := exists (select 1 from public.projects where id = old.project_id);
    elsif tg_table_name in ('project_baseline_items', 'project_baseline_tasks', 'project_baseline_allocations') then
      v_parent_exists := exists (select 1 from public.project_baselines where id = old.baseline_id);
    else
      v_parent_exists := exists (select 1 from public.project_certificates where id = old.certificate_id);
    end if;
    if v_parent_exists then
      raise exception '% es un registro histórico: no se puede borrar', tg_table_name using errcode = '42501';
    end if;
    return old;
  end if;
  if tg_table_name = 'project_certificates' then
    -- Solo cambian el estado y sus datos de auditoría.
    if (to_jsonb(new) - array['status','approved_at','approved_by','voided_at','voided_by','void_reason'])
       is distinct from (to_jsonb(old) - array['status','approved_at','approved_by','voided_at','voided_by','void_reason'])
       or not ((old.status = 'issued' and new.status in ('approved', 'voided'))
               or (old.status = 'approved' and new.status = 'voided')) then
      raise exception 'Un certificado emitido no se modifica (solo se aprueba o se anula)' using errcode = '42501';
    end if;
    return new;
  end if;
  raise exception '% es un registro histórico: no se puede modificar', tg_table_name using errcode = '42501';
end $$;

create trigger trg_bloquear_cambios before update or delete on public.project_baseline_tasks
  for each row execute function public.planificacion_bloquear_cambios();
create trigger trg_bloquear_cambios before update or delete on public.project_baseline_allocations
  for each row execute function public.planificacion_bloquear_cambios();
create trigger trg_bloquear_cambios before update or delete on public.task_progress_entries
  for each row execute function public.planificacion_bloquear_cambios();

-- ── 6. RLS y permisos: lectura para miembros, escritura solo por funciones ─
do $$
declare t text;
begin
  foreach t in array array['project_plans','project_tasks','project_task_allocations','project_plan_exclusions',
                           'project_task_dependencies','task_progress_entries','project_baseline_tasks',
                           'project_baseline_allocations'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_org_member(organization_id))', t || '_select_member', t);
  end loop;
end $$;

-- ── 7. Funciones ───────────────────────────────────────────────────────────

-- 7.1 Guardar el plan completo de una obra.
-- p_tasks: [{id, name, kind, rubro, sector, sort_order, duration_mode, duration_days, calendar,
--            work_quantity, work_unit, daily_yield, crews, start_not_before, template_key}]
-- p_allocations: [{task_id, budget_item_id, cost_weight, allocated_quantity}]
-- p_dependencies: [{predecessor_id, successor_id, link_type, lag_days}]
-- p_exclusions: [{budget_item_id, reason}]
-- p_expected_revision: la revisión leída (null si la obra todavía no tiene plan).
-- Devuelve la revisión nueva.
create or replace function public.save_project_plan(
  p_project_id uuid, p_expected_revision integer,
  p_tasks jsonb, p_allocations jsonb, p_dependencies jsonb, p_exclusions jsonb
) returns integer
language plpgsql security definer set search_path to 'public' as $$
declare
  v_org uuid; v_rev integer; v_bad text; v_n integer;
begin
  select organization_id into v_org from public.projects where id = p_project_id for update;
  if v_org is null then raise exception 'Obra inexistente' using errcode = 'P0002'; end if;
  perform public.planificacion_exigir_editor(v_org);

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
end $$;

-- 7.2 Avance de los ítems derivado del avance de sus tareas a una fecha (ponderado por peso).
create or replace function public.item_progress_from_tasks(p_project_id uuid, p_date date)
returns table (budget_item_id uuid, cumulative_percent numeric)
language sql stable security invoker set search_path to 'public' as $$
  select a.budget_item_id, round(sum(a.cost_weight * coalesce(p.cumulative_percent, 0)) / 100, 4)
  from public.project_task_allocations a
  left join public.task_progress_at(p_project_id, p_date) p on p.task_id = a.task_id
  where a.project_id = p_project_id
  group by a.budget_item_id
$$;

-- 7.3 Registrar avance de una tarea (o corregir una medición anterior).
-- Con p_sync_items, registra en progress_entries el avance derivado de cada ítem de la tarea
-- (la medición contractual que usa el certificado). Sin él, el ítem se mide aparte.
create or replace function public.record_task_progress(
  p_task_id uuid, p_measured_on date, p_method text, p_value numeric,
  p_note text default null, p_supersedes uuid default null, p_reason text default null,
  p_sync_items boolean default true
) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  v_task record; v_pct numeric; v_id uuid; v_old record; v_synced integer := 0; r record; d date;
begin
  select t.id, t.project_id, t.organization_id, t.name, t.kind, t.work_quantity into v_task
  from public.project_tasks t where t.id = p_task_id for update;
  if v_task.id is null then raise exception 'Tarea inexistente' using errcode = 'P0002'; end if;
  perform public.planificacion_exigir_editor(v_task.organization_id);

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
end $$;

-- 7.4 Fijar línea base desde el plan de tareas.
-- p_items: [{budget_item_id, task_id, rubro, description, unit, quantity, unit_cost, total_cost, daily_yield, crews}]
-- p_tasks: [{task_id, start_date, end_date, duration_days}] calculadas por services/scheduleEngine.ts.
-- El servidor exige la revisión del plan leída, todos los ítems planificados o excluidos, las mismas
-- tareas que el plan y los mismos ítems y cantidades que el presupuesto; copia del plan los datos
-- de las tareas, las asignaciones y los vínculos.
create or replace function public.create_project_baseline_from_plan(
  p_project_id uuid, p_name text, p_engine_version text, p_expected_revision integer,
  p_schedule_params jsonb, p_items jsonb, p_tasks jsonb
) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare
  v_org uuid; v_rev integer; v_id uuid; v_number integer; v_bad integer;
begin
  select organization_id into v_org from public.projects where id = p_project_id for update;
  if v_org is null then raise exception 'Obra inexistente' using errcode = 'P0002'; end if;
  perform public.planificacion_exigir_editor(v_org);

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
end $$;

-- ── 8. Ejecución de funciones ──────────────────────────────────────────────
revoke all on function public.planificacion_exigir_baseline_de_plan() from public, anon, authenticated;
revoke all on function public.save_project_plan(uuid, integer, jsonb, jsonb, jsonb, jsonb),
  public.record_task_progress(uuid, date, text, numeric, text, uuid, text, boolean),
  public.create_project_baseline_from_plan(uuid, text, text, integer, jsonb, jsonb, jsonb),
  public.task_progress_at(uuid, date), public.item_progress_from_tasks(uuid, date) from public, anon;
grant execute on function public.save_project_plan(uuid, integer, jsonb, jsonb, jsonb, jsonb),
  public.record_task_progress(uuid, date, text, numeric, text, uuid, text, boolean),
  public.create_project_baseline_from_plan(uuid, text, text, integer, jsonb, jsonb, jsonb),
  public.task_progress_at(uuid, date), public.item_progress_from_tasks(uuid, date) to authenticated;
