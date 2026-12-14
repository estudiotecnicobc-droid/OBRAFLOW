-- ============================================================================
-- Planificación y seguimiento: línea base fija, registro de avance con fecha y
-- certificados de avance en Supabase.
-- Spec: docs/specs/planificacion-datos-historicos.md · Tests: supabase/tests/planificacion/
--
-- Principios (dictámenes de GPT y Gemini del 14-dic-2026):
--  * Las tablas nuevas solo se escriben por funciones SECURITY DEFINER que validan
--    empresa y rol; el cliente solo puede leer (RLS por organization_id).
--  * Historia inmutable: triggers bloquean UPDATE/DELETE (salvo la cascada al borrar
--    la obra y las transiciones de estado del certificado).
--  * Claves compuestas (id, organization_id) para que un hijo no pueda apuntar a un
--    padre de otra empresa.
--  * Fechas de obra como date (fecha civil); auditoría con timestamptz.
-- Migración solo aditiva: no modifica ni borra datos existentes.
-- ============================================================================

-- ── 0. Claves compuestas en tablas existentes ──────────────────────────────
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'projects_id_org_key') then
    alter table public.projects add constraint projects_id_org_key unique (id, organization_id);
  end if;
end $$;

create or replace function public.obra_hoy() returns date
language sql stable set search_path to 'public' as
$$ select (now() at time zone 'America/Argentina/Buenos_Aires')::date $$;

-- Rechaza si el usuario no es owner/admin/editor de la empresa.
create or replace function public.planificacion_exigir_editor(p_org uuid) returns void
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if auth.uid() is null or not public.is_org_member_with_role(p_org, array['owner','admin','editor']) then
    raise exception 'Sin permiso para modificar la planificación de esta obra' using errcode = '42501';
  end if;
end $$;

create or replace function public.planificacion_exigir_admin(p_org uuid) returns void
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if auth.uid() is null or not public.is_org_member_with_role(p_org, array['owner','admin']) then
    raise exception 'Solo un administrador de la empresa puede hacer esto' using errcode = '42501';
  end if;
end $$;

-- ── 1. Línea base ──────────────────────────────────────────────────────────
create table public.project_baselines (
  id                    uuid primary key default gen_random_uuid(),
  organization_id       uuid not null,
  project_id            uuid not null,
  number                integer not null check (number > 0),
  name                  text not null check (length(btrim(name)) between 1 and 200),
  created_at            timestamptz not null default now(),
  created_by            uuid default auth.uid(),
  engine_version        text not null,
  currency              text not null default 'ARS',
  total_cost            numeric(18,2) not null check (total_cost >= 0),
  schedule_start        date not null,
  schedule_end          date not null check (schedule_end >= schedule_start),
  schedule_params       jsonb not null,
  dependencies_snapshot jsonb not null default '[]'::jsonb,
  unique (project_id, number),
  unique (id, organization_id),
  foreign key (project_id, organization_id) references public.projects (id, organization_id) on delete cascade
);
comment on table public.project_baselines is
  'Línea base (foto inmutable del cronograma y del costo). La vigente es la de mayor number de la obra.';

create table public.project_baseline_items (
  id                    uuid primary key default gen_random_uuid(),
  baseline_id           uuid not null,
  organization_id       uuid not null,
  source_budget_item_id uuid not null,  -- referencia histórica, sin FK: la foto sobrevive si se borra el ítem
  task_id               uuid,
  rubro                 text,
  description           text not null,
  unit                  text,
  quantity              numeric(14,4) not null check (quantity >= 0),
  unit_cost             numeric(18,4) not null check (unit_cost >= 0),
  total_cost            numeric(18,2) not null check (total_cost >= 0),
  start_date            date not null,
  end_date              date not null check (end_date >= start_date),
  duration_days         integer not null check (duration_days >= 0),
  daily_yield           numeric(14,4),
  crews                 integer,
  sort_order            integer not null,
  unique (baseline_id, source_budget_item_id),
  foreign key (baseline_id, organization_id) references public.project_baselines (id, organization_id) on delete cascade
);
create index project_baseline_items_baseline_idx on public.project_baseline_items (baseline_id, sort_order);

-- ── 2. Registro de avance ──────────────────────────────────────────────────
create table public.progress_entries (
  id                  uuid primary key default gen_random_uuid(),
  organization_id     uuid not null,
  project_id          uuid not null,
  budget_item_id      uuid not null,  -- sin FK: el historial sobrevive si se borra el ítem
  item_description    text,
  measured_on         date not null,
  recorded_at         timestamptz not null default now(),
  method              text not null check (method in ('percent', 'quantity')),
  quantity_done       numeric(14,4) check (quantity_done >= 0),
  budget_quantity     numeric(14,4),
  cumulative_percent  numeric(7,4) not null check (cumulative_percent between 0 and 100),
  supersedes_entry_id uuid,
  correction_reason   text,
  note                text,
  created_by          uuid default auth.uid(),
  unique (id, organization_id),
  foreign key (project_id, organization_id) references public.projects (id, organization_id) on delete cascade,
  foreign key (supersedes_entry_id, organization_id) references public.progress_entries (id, organization_id) on delete cascade,
  check ((supersedes_entry_id is null) = (correction_reason is null)),
  check (method <> 'quantity' or quantity_done is not null)
);
create unique index progress_entries_supersede_once on public.progress_entries (supersedes_entry_id) where supersedes_entry_id is not null;
create index progress_entries_item_idx on public.progress_entries (project_id, budget_item_id, measured_on desc, recorded_at desc);
comment on table public.progress_entries is
  'Mediciones de avance acumulado por ítem y fecha. Append-only: una corrección es un registro nuevo que reemplaza a otro (supersedes_entry_id).';

-- Avance vigente de cada ítem a una fecha: última medición no reemplazada con measured_on <= fecha.
create or replace function public.progress_at(p_project_id uuid, p_date date)
returns table (budget_item_id uuid, cumulative_percent numeric, measured_on date)
language sql stable security invoker set search_path to 'public' as $$
  select distinct on (e.budget_item_id) e.budget_item_id, e.cumulative_percent, e.measured_on
  from public.progress_entries e
  where e.project_id = p_project_id
    and e.measured_on <= p_date
    and not exists (select 1 from public.progress_entries s where s.supersedes_entry_id = e.id)
  order by e.budget_item_id, e.measured_on desc, e.recorded_at desc
$$;

-- ── 3. Certificados ────────────────────────────────────────────────────────
create table public.project_certificates (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null,
  project_id        uuid not null,
  number            integer not null check (number > 0),
  period_start      date not null,
  period_end        date not null check (period_end >= period_start),
  status            text not null default 'issued' check (status in ('issued', 'approved', 'voided')),
  baseline_id       uuid not null,
  currency          text not null default 'ARS',
  contract_total    numeric(18,2) not null,
  additional_total  numeric(18,2) not null default 0,
  previous_amount   numeric(18,2) not null,
  cumulative_amount numeric(18,2) not null,
  period_amount     numeric(18,2) not null,
  calc_version      text not null,
  idempotency_key   uuid not null,
  issued_at         timestamptz not null default now(),
  issued_by         uuid default auth.uid(),
  approved_at       timestamptz,
  approved_by       uuid,
  voided_at         timestamptz,
  voided_by         uuid,
  void_reason       text,
  unique (project_id, number),
  unique (project_id, idempotency_key),
  unique (id, organization_id),
  foreign key (project_id, organization_id) references public.projects (id, organization_id) on delete cascade,
  foreign key (baseline_id, organization_id) references public.project_baselines (id, organization_id),
  check (status <> 'approved' or approved_at is not null),
  check (status <> 'voided' or (voided_at is not null and void_reason is not null))
);

create table public.project_certificate_items (
  id                    uuid primary key default gen_random_uuid(),
  certificate_id        uuid not null,
  organization_id       uuid not null,
  baseline_item_id      uuid,
  source_budget_item_id uuid not null,
  is_additional         boolean not null default false,
  rubro                 text,
  description           text not null,
  unit                  text,
  quantity              numeric(14,4) not null,
  unit_price            numeric(18,4) not null,
  total_amount          numeric(18,2) not null,
  previous_percent      numeric(7,4) not null,
  cumulative_percent    numeric(7,4) not null,
  period_percent        numeric(8,4) not null,
  previous_amount       numeric(18,2) not null,
  cumulative_amount     numeric(18,2) not null,
  period_amount         numeric(18,2) not null,  -- puede ser negativo (corrección a la baja)
  sort_order            integer not null,
  foreign key (certificate_id, organization_id) references public.project_certificates (id, organization_id) on delete cascade
);
create index project_certificate_items_cert_idx on public.project_certificate_items (certificate_id, sort_order);

-- ── 4. Inmutabilidad ───────────────────────────────────────────────────────
-- DELETE solo cuando ya no existe el padre (cascada al borrar la obra o la empresa).
create or replace function public.planificacion_bloquear_cambios() returns trigger
language plpgsql set search_path to 'public' as $$
declare v_parent_exists boolean;
begin
  if tg_op = 'DELETE' then
    -- Un IF por tabla: PL/pgSQL resuelve old.<columna> al ejecutar cada sentencia.
    if tg_table_name in ('project_baselines', 'progress_entries', 'project_certificates') then
      v_parent_exists := exists (select 1 from public.projects where id = old.project_id);
    elsif tg_table_name = 'project_baseline_items' then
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

create trigger trg_bloquear_cambios before update or delete on public.project_baselines
  for each row execute function public.planificacion_bloquear_cambios();
create trigger trg_bloquear_cambios before update or delete on public.project_baseline_items
  for each row execute function public.planificacion_bloquear_cambios();
create trigger trg_bloquear_cambios before update or delete on public.progress_entries
  for each row execute function public.planificacion_bloquear_cambios();
create trigger trg_bloquear_cambios before update or delete on public.project_certificates
  for each row execute function public.planificacion_bloquear_cambios();
create trigger trg_bloquear_cambios before update or delete on public.project_certificate_items
  for each row execute function public.planificacion_bloquear_cambios();

-- ── 5. RLS y permisos: lectura para miembros, escritura solo por funciones ─
do $$
declare t text;
begin
  foreach t in array array['project_baselines','project_baseline_items','progress_entries','project_certificates','project_certificate_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_org_member(organization_id))', t || '_select_member', t);
  end loop;
end $$;

-- ── 6. Funciones ───────────────────────────────────────────────────────────

-- 6.1 Fijar línea base. p_items: [{budget_item_id, task_id, rubro, description, unit, quantity,
-- unit_cost, total_cost, start_date, end_date, duration_days, daily_yield, crews}]
-- Las fechas las calcula el motor del cliente (services/scheduleEngine.ts); acá se valida
-- que la foto corresponda exactamente al presupuesto actual.
create or replace function public.create_project_baseline(
  p_project_id uuid, p_name text, p_engine_version text,
  p_schedule_params jsonb, p_dependencies jsonb, p_items jsonb
) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare
  v_org uuid; v_id uuid; v_number integer; v_bad integer;
begin
  select organization_id into v_org from public.projects where id = p_project_id for update;
  if v_org is null then raise exception 'Obra inexistente' using errcode = 'P0002'; end if;
  perform public.planificacion_exigir_editor(v_org);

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
end $$;

-- 6.2 Registrar avance (o corregir una medición anterior).
-- p_method 'percent': p_value es el % acumulado. 'quantity': p_value es la cantidad acumulada ejecutada.
create or replace function public.record_progress(
  p_budget_item_id uuid, p_measured_on date, p_method text, p_value numeric,
  p_note text default null, p_supersedes uuid default null, p_reason text default null
) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare
  v_item record; v_pct numeric; v_id uuid; v_cache numeric; v_old record;
begin
  select b.id, b.project_id, b.organization_id, b.quantity into v_item
  from public.budget_items b where b.id = p_budget_item_id for update;
  if v_item.id is null then raise exception 'Ítem inexistente' using errcode = 'P0002'; end if;
  perform public.planificacion_exigir_editor(v_item.organization_id);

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
end $$;

-- 6.3 Renglones de un certificado al cierre de un período (uso interno).
-- Contrato = ítems de la línea base vigente a sus precios congelados.
-- Adicionales = ítems actuales que no están en la línea base, a precio informado por el cliente
-- (p_additional_prices: {"<budget_item_id>": precio_unitario}).
create or replace function public.certificate_lines(p_project_id uuid, p_period_end date, p_additional_prices jsonb)
returns table (
  baseline_item_id uuid, source_budget_item_id uuid, is_additional boolean, rubro text, description text, unit text,
  quantity numeric, unit_price numeric, total_amount numeric,
  previous_percent numeric, cumulative_percent numeric, previous_amount numeric, cumulative_amount numeric, sort_order integer)
language sql stable security definer set search_path to 'public' as $$
  with base as (
    select id from public.project_baselines where project_id = p_project_id order by number desc limit 1
  ), prev as (
    select ci.source_budget_item_id, ci.cumulative_percent, ci.cumulative_amount
    from public.project_certificate_items ci
    where ci.certificate_id = (select c.id from public.project_certificates c
                               where c.project_id = p_project_id and c.status <> 'voided'
                               order by c.number desc limit 1)
  ), prog as (
    select * from public.progress_at(p_project_id, p_period_end)
  ), contrato as (
    select bi.id as baseline_item_id, bi.source_budget_item_id, false as is_additional, bi.rubro, bi.description, bi.unit,
           bi.quantity, bi.unit_cost as unit_price, bi.total_cost as total_amount, bi.sort_order
    from public.project_baseline_items bi where bi.baseline_id = (select id from base)
  ), adicionales as (
    select null::uuid, b.id, true, t.category, coalesce(t.name, 'Ítem adicional'), t.unit,
           b.quantity, (p_additional_prices ->> b.id::text)::numeric,
           round(b.quantity * (p_additional_prices ->> b.id::text)::numeric, 2),
           100000 + coalesce(b.sort_order, 0)
    from public.budget_items b
    left join public.tasks t on t.id = b.task_id
    where b.project_id = p_project_id
      and not exists (select 1 from contrato c where c.source_budget_item_id = b.id)
  ), renglones as (
    select * from contrato union all select * from adicionales
  )
  select r.baseline_item_id, r.source_budget_item_id, r.is_additional, r.rubro, r.description, r.unit,
         r.quantity, r.unit_price, r.total_amount,
         coalesce(pv.cumulative_percent, 0), coalesce(pg.cumulative_percent, 0),
         coalesce(pv.cumulative_amount, 0),
         round(coalesce(r.total_amount, 0) * coalesce(pg.cumulative_percent, 0) / 100, 2),
         (row_number() over (order by r.sort_order))::integer
  from renglones r
  left join prev pv on pv.source_budget_item_id = r.source_budget_item_id
  left join prog pg on pg.budget_item_id = r.source_budget_item_id
$$;

-- Vista previa (no guarda nada). Mismo cálculo que la emisión.
create or replace function public.preview_certificate(p_project_id uuid, p_period_end date, p_additional_prices jsonb default '{}'::jsonb)
returns setof jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.projects where id = p_project_id;
  if v_org is null or not public.is_org_member(v_org) then
    raise exception 'Sin acceso a esta obra' using errcode = '42501';
  end if;
  return query select to_jsonb(l) from public.certificate_lines(p_project_id, p_period_end, coalesce(p_additional_prices, '{}'::jsonb)) l;
end $$;

-- 6.4 Emitir certificado. Idempotente por p_idempotency_key.
create or replace function public.issue_certificate(
  p_project_id uuid, p_period_start date, p_period_end date, p_idempotency_key uuid,
  p_additional_prices jsonb default '{}'::jsonb
) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare
  v_org uuid; v_id uuid; v_number integer; v_baseline uuid; v_last_end date;
begin
  select organization_id into v_org from public.projects where id = p_project_id for update;
  if v_org is null then raise exception 'Obra inexistente' using errcode = 'P0002'; end if;
  perform public.planificacion_exigir_editor(v_org);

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
end $$;

-- 6.5 Aprobar y anular (solo administradores).
create or replace function public.approve_certificate(p_certificate_id uuid) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v_cert record;
begin
  select * into v_cert from public.project_certificates where id = p_certificate_id for update;
  if v_cert.id is null then raise exception 'Certificado inexistente' using errcode = 'P0002'; end if;
  perform public.planificacion_exigir_admin(v_cert.organization_id);
  if v_cert.status <> 'issued' then raise exception 'Solo se aprueba un certificado emitido' using errcode = '22023'; end if;
  update public.project_certificates set status = 'approved', approved_at = now(), approved_by = auth.uid() where id = p_certificate_id;
end $$;

create or replace function public.void_certificate(p_certificate_id uuid, p_reason text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v_cert record;
begin
  select * into v_cert from public.project_certificates where id = p_certificate_id;
  if v_cert.id is null then raise exception 'Certificado inexistente' using errcode = 'P0002'; end if;
  perform public.planificacion_exigir_admin(v_cert.organization_id);
  perform 1 from public.projects where id = v_cert.project_id for update;
  if v_cert.status = 'voided' then raise exception 'El certificado ya está anulado' using errcode = '22023'; end if;
  if exists (select 1 from public.project_certificates where project_id = v_cert.project_id and status <> 'voided' and number > v_cert.number) then
    raise exception 'Solo se puede anular el último certificado vigente' using errcode = '22023';
  end if;
  if p_reason is null or btrim(p_reason) = '' then raise exception 'Indicá el motivo de la anulación' using errcode = '22023'; end if;
  update public.project_certificates set status = 'voided', voided_at = now(), voided_by = auth.uid(), void_reason = btrim(p_reason)
  where id = p_certificate_id;
end $$;

-- ── 7. Ejecución de funciones ──────────────────────────────────────────────
revoke all on function public.planificacion_exigir_editor(uuid), public.planificacion_exigir_admin(uuid),
  public.certificate_lines(uuid, date, jsonb), public.planificacion_bloquear_cambios() from public, anon, authenticated;
revoke all on function public.create_project_baseline(uuid, text, text, jsonb, jsonb, jsonb),
  public.record_progress(uuid, date, text, numeric, text, uuid, text),
  public.preview_certificate(uuid, date, jsonb),
  public.issue_certificate(uuid, date, date, uuid, jsonb),
  public.approve_certificate(uuid), public.void_certificate(uuid, text),
  public.progress_at(uuid, date), public.obra_hoy() from public, anon;
grant execute on function public.create_project_baseline(uuid, text, text, jsonb, jsonb, jsonb),
  public.record_progress(uuid, date, text, numeric, text, uuid, text),
  public.preview_certificate(uuid, date, jsonb),
  public.issue_certificate(uuid, date, date, uuid, jsonb),
  public.approve_certificate(uuid), public.void_certificate(uuid, text),
  public.progress_at(uuid, date), public.obra_hoy() to authenticated;
