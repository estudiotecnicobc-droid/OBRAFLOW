-- Panel de administración (F2 y F3): uso por usuario, revisión de obras, problemas, errores, visitas y acciones.
--
-- Tablas nuevas con RLS sin políticas y sin permisos para anon ni authenticated: se escriben y se leen
-- solo por funciones SECURITY DEFINER. Las de lectura empiezan con el rechazo 42501 a quien no es master_admin.
-- Los hechos sobre los datos (obra creada, ítems cargados…) los registran triggers en la base, no el navegador:
-- un error al registrar nunca corta el guardado del usuario. No se registra lo que hace el propio master_admin.
-- Rollback: supabase/rollback/20270101100000_revertir_admin_panel_uso_revision.sql

-- ── Tablas ──────────────────────────────────────────────────────────────────
create table public.app_events (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  user_id uuid not null references auth.users(id) on delete cascade,
  organization_id uuid,
  project_id uuid,
  event text not null,
  n integer not null default 1,
  props jsonb not null default '{}'::jsonb
);
comment on column public.app_events.n is 'Cantidad agrupada: ítems, veces o, en «activo», minutos de uso.';
create index app_events_last on public.app_events (last_at desc);
create index app_events_user on public.app_events (user_id, last_at desc);
create index app_events_org on public.app_events (organization_id, last_at desc);

create table public.problem_reports (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid references auth.users(id) on delete set null,
  organization_id uuid,
  project_id uuid,
  message text not null check (length(message) between 5 and 2000),
  screen text,
  browser text,
  viewport text,
  app_version text,
  last_error text,
  status text not null default 'nuevo' check (status in ('nuevo', 'en_curso', 'resuelto', 'descartado')),
  note text,
  updated_at timestamptz not null default now()
);
create index problem_reports_created on public.problem_reports (created_at desc);

create table public.app_error_groups (
  fingerprint text primary key,
  message text not null,
  kind text not null,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  total integer not null default 0,
  status text not null default 'nuevo' check (status in ('nuevo', 'en_curso', 'corregido', 'ignorado')),
  reappeared boolean not null default false,
  note text
);
create table public.app_errors (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  fingerprint text not null references public.app_error_groups(fingerprint) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  organization_id uuid,
  project_id uuid,
  screen text,
  browser text,
  app_version text,
  stack text
);
create index app_errors_group on public.app_errors (fingerprint, occurred_at desc);
create index app_errors_user on public.app_errors (user_id, occurred_at desc);

create table public.site_visits (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  page text not null,
  ref text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  mobile boolean,
  visitor text
);
create index site_visits_at on public.site_visits (occurred_at desc);
create index site_visits_visitor on public.site_visits (visitor, occurred_at desc);

-- Sal diaria: se borra la de días anteriores, así el código de visitante no se puede volver a asociar a una IP.
create table public.site_visit_salt (
  day date primary key,
  salt text not null default gen_random_uuid()::text || gen_random_uuid()::text
);

create table public.project_reviews (
  project_id uuid primary key references public.projects(id) on delete cascade,
  status text not null check (status in ('ok', 'revisar', 'con_problemas')),
  note text,
  reviewed_at timestamptz not null default now(),
  reviewed_by uuid
);

create table public.admin_actions (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor_id uuid not null,
  action text not null,
  target_type text not null,
  target_id text not null,
  detail jsonb not null default '{}'::jsonb,
  reason text
);
create index admin_actions_at on public.admin_actions (created_at desc);
create index admin_actions_target on public.admin_actions (target_type, target_id, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['app_events', 'problem_reports', 'app_error_groups', 'app_errors', 'site_visits',
                           'site_visit_salt', 'project_reviews', 'admin_actions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- ── Registro de hechos (uso interno) ────────────────────────────────────────
-- Agrupa: el mismo hecho de la misma persona en la misma obra dentro de 10 minutos suma en la misma fila.
create function public._log_app_event(p_event text, p_org uuid, p_project uuid, p_n integer, p_props jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_id bigint;
begin
  if v_user is null or coalesce(p_n, 0) <= 0 or public.is_master_admin() then
    return;
  end if;
  select e.id into v_id
  from public.app_events e
  where e.user_id = v_user and e.last_at > now() - interval '10 minutes'
    and e.event = p_event
    and e.organization_id is not distinct from p_org
    and e.project_id is not distinct from p_project
    and e.props = coalesce(p_props, '{}'::jsonb)
  order by e.last_at desc limit 1;

  if v_id is not null then
    update public.app_events set n = n + p_n, last_at = now() where id = v_id;
    return;
  end if;
  if (select count(*) from public.app_events e where e.user_id = v_user and e.last_at > now() - interval '1 day') >= 1500 then
    return;
  end if;
  insert into public.app_events (user_id, organization_id, project_id, event, n, props)
  values (v_user, p_org, p_project, p_event, p_n, coalesce(p_props, '{}'::jsonb));
end;
$$;

-- Trigger por sentencia: cuenta filas por empresa y obra. TG_ARGV[0] = nombre del hecho.
create function public._trg_log_rows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare r record;
begin
  if auth.uid() is null then return null; end if;
  for r in
    select nullif(to_jsonb(f) ->> 'organization_id', '')::uuid as org,
           nullif(to_jsonb(f) ->> 'project_id', '')::uuid as prj,
           count(*)::integer as n
    from filas f group by 1, 2
  loop
    perform public._log_app_event(tg_argv[0], r.org, r.prj, r.n,
      case when exists (select 1 from public.projects p where p.id = r.prj and p.name like 'Casa de ejemplo%')
           then '{"ejemplo": true}'::jsonb else '{}'::jsonb end);
  end loop;
  return null;
exception when others then
  raise warning 'registro de uso: %', sqlerrm;
  return null;
end;
$$;

create function public._trg_log_project()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform public._log_app_event(
      case when new.name like 'Casa de ejemplo%' then 'obra_ejemplo' else 'obra_creada' end,
      new.organization_id, new.id, 1, jsonb_build_object('nombre', left(new.name, 120)));
  elsif tg_op = 'DELETE' then
    perform public._log_app_event('obra_eliminada', old.organization_id, old.id, 1, jsonb_build_object('nombre', left(old.name, 120)));
  elsif new.status is distinct from old.status then
    perform public._log_app_event('obra_estado', new.organization_id, new.id, 1, jsonb_build_object('estado', new.status));
  end if;
  return null;
exception when others then
  raise warning 'registro de uso: %', sqlerrm;
  return null;
end;
$$;

create trigger trg_log_project after insert or delete or update of status on public.projects
  for each row execute function public._trg_log_project();

do $$
declare
  r record;
begin
  for r in select * from (values
    ('budget_items',          'insert', 'items_agregados'),
    ('budget_items',          'update', 'items_modificados'),
    ('budget_items',          'delete', 'items_eliminados'),
    ('tasks',                 'insert', 'tareas_agregadas'),
    ('tasks',                 'update', 'tareas_modificadas'),
    ('materials',             'insert', 'materiales_agregados'),
    ('materials',             'update', 'materiales_modificados'),
    ('invitations',           'insert', 'invitacion_creada'),
    ('project_certificates',  'insert', 'certificado_creado'),
    ('task_progress_entries', 'insert', 'avance_cargado')
  ) as v(tabla, op, hecho) loop
    if to_regclass('public.' || r.tabla) is not null then
      execute format(
        'create trigger trg_log_uso_%s after %s on public.%I referencing %s table as filas for each statement execute function public._trg_log_rows(%L)',
        r.op, r.op, r.tabla, case when r.op = 'delete' then 'old' else 'new' end, r.hecho);
    end if;
  end loop;
end $$;

-- ── Escritura desde la app ──────────────────────────────────────────────────
-- Empresa y obra declaradas por el navegador: solo se guardan si la persona pertenece a esa empresa.
create function public._own_scope(p_org uuid, p_project uuid, out org uuid, out prj uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_org is not null and public.is_member_of_org(p_org) then
    org := p_org;
    select p.id into prj from public.projects p where p.id = p_project and p.organization_id = p_org;
  end if;
end;
$$;

create function public.log_event(p_event text, p_props jsonb default '{}'::jsonb, p_org uuid default null, p_project uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_props jsonb;
  s record;
begin
  if auth.uid() is null or p_event is null
     or p_event not in ('activo', 'pantalla', 'reporte_exportado', 'presupuesto_rapido', 'origen') then
    return;
  end if;
  select coalesce(jsonb_object_agg(k.key, left(k.value, 60)), '{}'::jsonb) into v_props
  from jsonb_each_text(case when jsonb_typeof(p_props) = 'object' then p_props else '{}'::jsonb end) k
  where k.key in ('detalle', 'formato', 'utm_source', 'utm_medium', 'utm_campaign', 'ref') and k.value is not null;

  -- El origen se guarda una sola vez y solo para cuentas recién creadas.
  if p_event = 'origen' and (
    exists (select 1 from public.app_events e where e.user_id = auth.uid() and e.event = 'origen')
    or not exists (select 1 from auth.users u where u.id = auth.uid() and u.created_at > now() - interval '1 day')
  ) then
    return;
  end if;

  select * into s from public._own_scope(p_org, p_project);
  perform public._log_app_event(p_event, s.org, s.prj, case when p_event = 'activo' then 5 else 1 end, v_props);
end;
$$;

create function public.report_problem(
  p_message text, p_screen text default null, p_browser text default null, p_viewport text default null,
  p_version text default null, p_last_error text default null, p_org uuid default null, p_project uuid default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  s record;
begin
  if auth.uid() is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_message, ''))) < 5 then
    raise exception 'Contanos un poco más sobre el problema.' using errcode = '22023';
  end if;
  if (select count(*) from public.problem_reports r where r.user_id = auth.uid() and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'Llegaste al máximo de informes por hoy.' using errcode = '54000';
  end if;
  select * into s from public._own_scope(p_org, p_project);
  insert into public.problem_reports (user_id, organization_id, project_id, message, screen, browser, viewport, app_version, last_error)
  values (auth.uid(), s.org, s.prj, left(trim(p_message), 2000), left(p_screen, 60), left(p_browser, 300),
          left(p_viewport, 20), left(p_version, 40), left(p_last_error, 500))
  returning id into v_id;
  return v_id;
end;
$$;

create function public.log_client_error(
  p_message text, p_kind text default 'error', p_stack text default null, p_screen text default null,
  p_browser text default null, p_version text default null, p_org uuid default null, p_project uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_msg text := left(trim(coalesce(p_message, '')), 500);
  v_kind text := case when p_kind in ('error', 'promesa', 'pantalla') then p_kind else 'error' end;
  v_fp text;
  s record;
begin
  if auth.uid() is null or v_msg = '' then return; end if;
  if (select count(*) from public.app_errors e where e.user_id = auth.uid() and e.occurred_at > now() - interval '1 day') >= 50 then
    return;
  end if;
  -- Misma falla = mismo texto sin identificadores ni números.
  v_fp := md5(v_kind || '|' || regexp_replace(regexp_replace(lower(v_msg),
    '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '#', 'g'), '[0-9]+', '#', 'g'));
  insert into public.app_error_groups (fingerprint, message, kind, total) values (v_fp, v_msg, v_kind, 1)
  on conflict (fingerprint) do update set
    total = app_error_groups.total + 1,
    last_at = now(),
    reappeared = app_error_groups.reappeared or app_error_groups.status = 'corregido',
    status = case when app_error_groups.status = 'corregido' then 'nuevo' else app_error_groups.status end;
  select * into s from public._own_scope(p_org, p_project);
  insert into public.app_errors (fingerprint, user_id, organization_id, project_id, screen, browser, app_version, stack)
  values (v_fp, auth.uid(), s.org, s.prj, left(p_screen, 60), left(p_browser, 300), left(p_version, 40), left(p_stack, 2000));
end;
$$;

-- Visitas al sitio público, sin cuenta ni IP guardada. Tope por visitante y general por día.
create function public.log_visit(p_page text, p_ref text default null, p_utm_source text default null,
  p_utm_medium text default null, p_utm_campaign text default null, p_mobile boolean default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_headers jsonb := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  v_ip text := coalesce(v_headers ->> 'cf-connecting-ip', split_part(coalesce(v_headers ->> 'x-forwarded-for', ''), ',', 1));
  v_day date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  v_salt text;
  v_visitor text;
begin
  if p_page is null or p_page not in ('inicio', 'ingreso', 'registro', 'terminos', 'privacidad') then return; end if;
  insert into public.site_visit_salt (day) values (v_day) on conflict do nothing;
  delete from public.site_visit_salt where day < v_day;
  select salt into v_salt from public.site_visit_salt where day = v_day;
  v_visitor := left(encode(sha256(convert_to(v_salt || v_ip || coalesce(v_headers ->> 'user-agent', ''), 'UTF8')), 'hex'), 20);
  if (select count(*) from public.site_visits v where v.visitor = v_visitor and v.occurred_at > now() - interval '1 day') >= 100
     or (select count(*) from public.site_visits v where v.occurred_at > now() - interval '1 day') >= 20000 then
    return;
  end if;
  insert into public.site_visits (page, ref, utm_source, utm_medium, utm_campaign, mobile, visitor)
  values (p_page, left(nullif(p_ref, ''), 100), left(nullif(lower(p_utm_source), ''), 60), left(nullif(lower(p_utm_medium), ''), 60),
          left(nullif(lower(p_utm_campaign), ''), 60), p_mobile, v_visitor);
end;
$$;

-- ── Lectura (solo master_admin) ─────────────────────────────────────────────
create function public._require_master_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_master_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end;
$$;

create function public.admin_pending()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._require_master_admin();
  return jsonb_build_object(
    'problemas', (select count(*) from public.problem_reports where status = 'nuevo'),
    'errores',   (select count(*) from public.app_error_groups where status = 'nuevo'),
    'obras_sin_revisar', (
      select count(*) from public.projects p
      where p.name not like 'Casa de ejemplo%'
        and exists (select 1 from public.budget_items b where b.project_id = p.id)
        and not exists (select 1 from public.project_reviews r where r.project_id = p.id)),
    'pruebas_vencen_7d', (
      select count(*) from public.organization_subscriptions s
      where s.status = 'trialing' and s.trial_ends_at between now() and now() + interval '7 days'),
    'medicion_desde', (select min(occurred_at) from public.app_events)
  );
end;
$$;

create function public.admin_usage(p_dias integer default 30)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_tz constant text := 'America/Argentina/Buenos_Aires';
  v_dias integer := least(greatest(coalesce(p_dias, 30), 1), 365);
  v_desde timestamptz;
  v_res jsonb;
begin
  perform public._require_master_admin();
  v_desde := (((now() at time zone v_tz)::date - (v_dias - 1))::timestamp) at time zone v_tz;
  with ev as (
    select e.*, (e.last_at at time zone v_tz)::date as dia from public.app_events e where e.last_at >= v_desde
      and (e.event not like 'items%' or not e.props ? 'ejemplo')
  ),
  por_usuario as (
    select ev.user_id, count(distinct ev.dia) as dias, max(ev.last_at) as ultimo,
           coalesce(sum(ev.n) filter (where ev.event = 'activo'), 0) as minutos,
           coalesce(sum(ev.n) filter (where ev.event in ('items_agregados', 'items_modificados')), 0) as items,
           coalesce(sum(ev.n) filter (where ev.event = 'obra_creada'), 0) as obras,
           coalesce(sum(ev.n) filter (where ev.event = 'reporte_exportado'), 0) as reportes,
           (array_agg(ev.props ->> 'detalle' order by ev.last_at desc) filter (where ev.event = 'pantalla'))[1] as ultima_pantalla
    from ev group by ev.user_id
  )
  select jsonb_build_object(
    'desde', v_desde,
    'activos', (select count(*) from por_usuario),
    'volvieron', (select count(*) from por_usuario where dias >= 2),
    'minutos', (select coalesce(sum(minutos), 0) from por_usuario),
    'por_dia', (
      select coalesce(jsonb_agg(jsonb_build_object('dia', d.dia,
        'usuarios', (select count(distinct ev.user_id) from ev where ev.dia = d.dia)) order by d.dia), '[]'::jsonb)
      from (select generate_series(v_desde at time zone v_tz, now() at time zone v_tz, interval '1 day')::date as dia) d),
    'pantallas', (
      select coalesce(jsonb_agg(jsonb_build_object('pantalla', x.p, 'veces', x.n, 'usuarios', x.u) order by x.u desc, x.n desc), '[]'::jsonb)
      from (select ev.props ->> 'detalle' as p, sum(ev.n) as n, count(distinct ev.user_id) as u
            from ev where ev.event = 'pantalla' group by 1) x),
    'hechos', (
      select coalesce(jsonb_agg(jsonb_build_object('hecho', x.event, 'cantidad', x.n, 'usuarios', x.u, 'cuentas', x.c) order by x.u desc, x.n desc), '[]'::jsonb)
      from (select ev.event, sum(ev.n) as n, count(distinct ev.user_id) as u, count(distinct ev.organization_id) as c
            from ev where ev.event not in ('pantalla', 'activo', 'origen') group by 1) x),
    'abandono', (
      select coalesce(jsonb_agg(jsonb_build_object('pantalla', x.p, 'usuarios', x.u) order by x.u desc), '[]'::jsonb)
      from (select pu.ultima_pantalla as p, count(*) as u from por_usuario pu
            where pu.ultima_pantalla is not null and pu.ultimo < now() - interval '7 days' group by 1) x),
    'usuarios', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'user_id', pu.user_id, 'email', u.email, 'nombre', p.full_name, 'dias', pu.dias, 'minutos', pu.minutos,
        'items', pu.items, 'obras', pu.obras, 'reportes', pu.reportes, 'ultimo', pu.ultimo, 'ultima_pantalla', pu.ultima_pantalla
      ) order by pu.ultimo desc), '[]'::jsonb)
      from por_usuario pu join auth.users u on u.id = pu.user_id left join public.profiles p on p.id = pu.user_id)
  ) into v_res;
  return v_res;
end;
$$;

create function public.admin_activity(p_user uuid default null, p_org uuid default null, p_event text default null,
  p_before timestamptz default null, p_limit integer default 100)
returns table (id bigint, occurred_at timestamptz, last_at timestamptz, user_id uuid, email text,
  organization_id uuid, organization_name text, project_id uuid, project_name text, event text, n integer, props jsonb)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform public._require_master_admin();
  return query
  select e.id, e.occurred_at, e.last_at, e.user_id, u.email::text, e.organization_id, o.name, e.project_id,
         coalesce(p.name, e.props ->> 'nombre'), e.event, e.n, e.props
  from public.app_events e
  join auth.users u on u.id = e.user_id
  left join public.organizations o on o.id = e.organization_id
  left join public.projects p on p.id = e.project_id
  where (p_user is null or e.user_id = p_user)
    and (p_org is null or e.organization_id = p_org)
    and (p_event is null or e.event = p_event)
    and (p_before is null or e.last_at < p_before)
  order by e.last_at desc, e.id desc
  limit least(greatest(coalesce(p_limit, 100), 1), 500);
end;
$$;

create function public.admin_list_projects()
returns table (project_id uuid, name text, organization_id uuid, organization_name text, owner_email text, status text,
  created_at timestamptz, updated_at timestamptz, es_ejemplo boolean, surface numeric, items integer,
  sin_cantidad integer, sin_precio integer, repetidos integer, review_status text, review_note text, reviewed_at timestamptz, cambio_despues boolean)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform public._require_master_admin();
  return query
  with it as (
    select b.project_id as pid, b.task_id as tid, b.quantity as q, b.updated_at as upd
    from public.budget_items b
  ),
  sin_costo as (
    select d.tid
    from (select distinct it.tid from it) d
    left join public.tasks t on t.id = d.tid
    where t.id is null
       or (coalesce(t.labor_cost, 0) = 0 and coalesce(t.fixed_cost, 0) = 0
           and not exists (select 1 from public.task_yields y join public.materials m on m.id = y.material_id
                           where y.task_id = t.id and y.quantity > 0 and m.cost > 0)
           and not exists (select 1 from public.task_labor_yields y where y.task_id = t.id and y.quantity > 0)
           and not exists (select 1 from public.task_tool_yields y where y.task_id = t.id and y.hours_per_unit > 0)
           and not exists (select 1 from public.task_crew_yields y where y.task_id = t.id::text and y.quantity > 0))
  ),
  ag as (
    select it.pid, count(*) as items, count(*) filter (where it.q <= 0) as sin_cantidad,
           count(*) filter (where sc.tid is not null) as sin_precio,
           count(*) - count(distinct it.tid) as repetidos, max(it.upd) as upd
    from it left join sin_costo sc on sc.tid = it.tid
    group by it.pid
  )
  select p.id, p.name, p.organization_id, o.name,
         (select u.email::text from public.organization_members m join auth.users u on u.id = m.user_id
          where m.organization_id = p.organization_id and m.role = 'owner' order by m.created_at limit 1),
         p.status, p.created_at, greatest(p.updated_at, ag.upd), p.name like 'Casa de ejemplo%', p.surface,
         coalesce(ag.items, 0)::integer, coalesce(ag.sin_cantidad, 0)::integer, coalesce(ag.sin_precio, 0)::integer,
         coalesce(ag.repetidos, 0)::integer, r.status, r.note, r.reviewed_at,
         coalesce(greatest(p.updated_at, ag.upd) > r.reviewed_at, false)
  from public.projects p
  left join public.organizations o on o.id = p.organization_id
  left join ag on ag.pid = p.id
  left join public.project_reviews r on r.project_id = p.id
  order by greatest(p.updated_at, ag.upd) desc;
end;
$$;

-- Contenido de una obra para revisarla (solo lectura). Cada apertura queda en admin_actions.
create function public.admin_open_project(p_project uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_res jsonb;
  v_tasks uuid[];
begin
  perform public._require_master_admin();
  if not exists (select 1 from public.projects where id = p_project) then
    raise exception 'La obra ya no existe.' using errcode = 'P0002';
  end if;
  select coalesce(array_agg(distinct b.task_id), '{}') into v_tasks from public.budget_items b where b.project_id = p_project;
  select jsonb_build_object(
    'project', (select to_jsonb(x) from (
      select p.id, p.name, p.client, p.address, p.currency, p.status, p.start_date, p.end_date, p.surface, p.construction_system,
             p.workday_hours, p.ggd_pct, p.ggi_pct, p.profit_pct, p.tax_pct, p.pricing, p.created_at, p.updated_at
      from public.projects p where p.id = p_project) x),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'task_id', b.task_id, 'quantity', b.quantity, 'updated_at', b.updated_at)
              order by b.sort_order nulls last, b.created_at), '[]'::jsonb) from public.budget_items b where b.project_id = p_project),
    'tasks', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'code', t.code, 'name', t.name, 'unit', t.unit, 'category', t.category,
              'labor_cost', t.labor_cost, 'daily_yield', t.daily_yield, 'fixed_cost', t.fixed_cost)), '[]'::jsonb)
              from public.tasks t where t.id = any (v_tasks)),
    'yields', (select coalesce(jsonb_agg(to_jsonb(y)), '[]'::jsonb) from public.task_yields y where y.task_id = any (v_tasks)),
    'labor_yields', (select coalesce(jsonb_agg(to_jsonb(y)), '[]'::jsonb) from public.task_labor_yields y where y.task_id = any (v_tasks)),
    'tool_yields', (select coalesce(jsonb_agg(to_jsonb(y)), '[]'::jsonb) from public.task_tool_yields y where y.task_id = any (v_tasks)),
    'crew_yields', (select coalesce(jsonb_agg(to_jsonb(y)), '[]'::jsonb) from public.task_crew_yields y where y.task_id = any (v_tasks::text[])),
    'materials', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'unit', m.unit, 'cost', m.cost)), '[]'::jsonb)
                  from public.materials m where m.id in (select y.material_id from public.task_yields y where y.task_id = any (v_tasks))),
    'tools', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'cost_per_hour', x.cost_per_hour)), '[]'::jsonb)
              from public.tools x where x.id in (select y.tool_id from public.task_tool_yields y where y.task_id = any (v_tasks))),
    'labor_categories', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'role', l.role, 'basic_hourly_rate', l.basic_hourly_rate,
                         'social_charges_percent', l.social_charges_percent, 'insurance_percent', l.insurance_percent)), '[]'::jsonb)
                         from public.labor_categories l
                         where l.organization_id = (select p.organization_id::text from public.projects p where p.id = p_project)),
    'crews', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'composition', c.composition)), '[]'::jsonb)
              from public.crews c where c.id in (select y.crew_id from public.task_crew_yields y where y.task_id = any (v_tasks::text[])))
  ) into v_res;
  insert into public.admin_actions (actor_id, action, target_type, target_id, detail)
  values (auth.uid(), 'ver_obra', 'obra', p_project::text, jsonb_build_object('nombre', v_res -> 'project' ->> 'name'));
  return v_res;
end;
$$;

create function public.admin_list_problems()
returns table (id uuid, created_at timestamptz, email text, organization_name text, project_name text, message text, screen text,
  browser text, viewport text, app_version text, last_error text, status text, note text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform public._require_master_admin();
  return query
  select r.id, r.created_at, u.email::text, o.name, p.name, r.message, r.screen, r.browser, r.viewport, r.app_version, r.last_error, r.status, r.note
  from public.problem_reports r
  left join auth.users u on u.id = r.user_id
  left join public.organizations o on o.id = r.organization_id
  left join public.projects p on p.id = r.project_id
  order by r.created_at desc limit 500;
end;
$$;

create function public.admin_list_errors()
returns table (fingerprint text, message text, kind text, first_at timestamptz, last_at timestamptz, total integer, usuarios integer,
  status text, reappeared boolean, note text, screens text[], last_stack text, last_browser text, last_version text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform public._require_master_admin();
  return query
  select g.fingerprint, g.message, g.kind, g.first_at, g.last_at, g.total,
         (select count(distinct e.user_id)::integer from public.app_errors e where e.fingerprint = g.fingerprint),
         g.status, g.reappeared, g.note,
         (select array_agg(distinct e.screen) from public.app_errors e where e.fingerprint = g.fingerprint and e.screen is not null),
         l.stack, l.browser, l.app_version
  from public.app_error_groups g
  left join lateral (select e.stack, e.browser, e.app_version from public.app_errors e
                     where e.fingerprint = g.fingerprint order by e.occurred_at desc limit 1) l on true
  order by (g.status = 'nuevo') desc, g.reappeared desc, g.last_at desc limit 300;
end;
$$;

create function public.admin_traffic(p_dias integer default 30)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_tz constant text := 'America/Argentina/Buenos_Aires';
  v_dias integer := least(greatest(coalesce(p_dias, 30), 1), 365);
  v_desde timestamptz;
  v_res jsonb;
begin
  perform public._require_master_admin();
  v_desde := (((now() at time zone v_tz)::date - (v_dias - 1))::timestamp) at time zone v_tz;
  with v as (
    select s.*, (s.occurred_at at time zone v_tz)::date as dia from public.site_visits s where s.occurred_at >= v_desde
  ),
  o as (
    select e.props, e.user_id from public.app_events e where e.event = 'origen' and e.occurred_at >= v_desde
  )
  select jsonb_build_object(
    'visitas', (select count(*) from v),
    'visitantes', (select count(distinct (v.dia, v.visitor)) from v),
    'celular', (select count(*) from v where v.mobile),
    'registro', (select count(distinct (v.dia, v.visitor)) from v where v.page = 'registro'),
    'altas', (select count(*) from auth.users u where u.created_at >= v_desde),
    'por_dia', (
      select coalesce(jsonb_agg(jsonb_build_object('dia', d.dia,
        'visitantes', (select count(distinct v.visitor) from v where v.dia = d.dia)) order by d.dia), '[]'::jsonb)
      from (select generate_series(v_desde at time zone v_tz, now() at time zone v_tz, interval '1 day')::date as dia) d),
    'origenes', (
      select coalesce(jsonb_agg(jsonb_build_object('origen', x.r, 'visitantes', x.n) order by x.n desc), '[]'::jsonb)
      from (select coalesce(v.ref, 'Directo') as r, count(distinct (v.dia, v.visitor)) as n from v group by 1 order by 2 desc limit 30) x),
    'campanias', (
      select coalesce(jsonb_agg(jsonb_build_object('source', x.s, 'medium', x.m, 'campaign', x.c, 'visitantes', x.n,
        'altas', (select count(distinct o.user_id) from o where o.props ->> 'utm_source' = x.s
                  and o.props ->> 'utm_medium' is not distinct from x.m and o.props ->> 'utm_campaign' is not distinct from x.c)
      ) order by x.n desc), '[]'::jsonb)
      from (select v.utm_source as s, v.utm_medium as m, v.utm_campaign as c, count(distinct (v.dia, v.visitor)) as n
            from v where v.utm_source is not null group by 1, 2, 3) x)
  ) into v_res;
  return v_res;
end;
$$;

create function public.admin_list_actions(p_org uuid default null, p_limit integer default 200)
returns table (id bigint, created_at timestamptz, actor_email text, action text, target_type text, target_id text, detail jsonb, reason text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform public._require_master_admin();
  return query
  select a.id, a.created_at, u.email::text, a.action, a.target_type, a.target_id, a.detail, a.reason
  from public.admin_actions a left join auth.users u on u.id = a.actor_id
  where p_org is null or (a.target_type = 'cuenta' and a.target_id = p_org::text)
  order by a.created_at desc limit least(greatest(coalesce(p_limit, 200), 1), 1000);
end;
$$;

-- ── Acciones (solo master_admin; cada una queda registrada) ─────────────────
create function public.admin_extend_trial(p_org uuid, p_days integer, p_reason text)
returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_before timestamptz;
  v_after timestamptz;
begin
  perform public._require_master_admin();
  if p_days is null or p_days not between 1 and 365 then
    raise exception 'Los días tienen que estar entre 1 y 365.' using errcode = '22023';
  end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Falta el motivo.' using errcode = '22023';
  end if;
  select s.trial_ends_at into v_before from public.organization_subscriptions s
  where s.organization_id = p_org and s.status = 'trialing' for update;
  if not found then
    raise exception 'La cuenta no está en período de prueba.' using errcode = '22023';
  end if;
  v_after := greatest(coalesce(v_before, now()), now()) + make_interval(days => p_days);
  update public.organization_subscriptions set trial_ends_at = v_after where organization_id = p_org;
  insert into public.admin_actions (actor_id, action, target_type, target_id, detail, reason)
  values (auth.uid(), 'extender_prueba', 'cuenta', p_org::text,
          jsonb_build_object('dias', p_days, 'antes', v_before, 'despues', v_after,
                             'nombre', (select o.name from public.organizations o where o.id = p_org)), trim(p_reason));
  return v_after;
end;
$$;

create function public.admin_add_note(p_org uuid, p_note text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_master_admin();
  if length(trim(coalesce(p_note, ''))) not between 1 and 2000
     or not exists (select 1 from public.organizations where id = p_org) then
    raise exception 'La nota está vacía o la cuenta no existe.' using errcode = '22023';
  end if;
  insert into public.admin_actions (actor_id, action, target_type, target_id, detail, reason)
  values (auth.uid(), 'nota', 'cuenta', p_org::text,
          jsonb_build_object('nombre', (select o.name from public.organizations o where o.id = p_org)), trim(p_note));
end;
$$;

create function public.admin_review_project(p_project uuid, p_status text, p_note text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_master_admin();
  insert into public.project_reviews (project_id, status, note, reviewed_by)
  values (p_project, p_status, nullif(left(trim(p_note), 2000), ''), auth.uid())
  on conflict (project_id) do update set status = excluded.status, note = excluded.note, reviewed_at = now(), reviewed_by = excluded.reviewed_by;
  insert into public.admin_actions (actor_id, action, target_type, target_id, detail, reason)
  values (auth.uid(), 'revisar_obra', 'obra', p_project::text,
          jsonb_build_object('estado', p_status, 'nombre', (select p.name from public.projects p where p.id = p_project)),
          nullif(left(trim(p_note), 2000), ''));
end;
$$;

create function public.admin_set_problem(p_id uuid, p_status text, p_note text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_master_admin();
  update public.problem_reports set status = p_status, note = nullif(left(trim(p_note), 2000), ''), updated_at = now() where id = p_id;
  insert into public.admin_actions (actor_id, action, target_type, target_id, detail)
  values (auth.uid(), 'estado_problema', 'problema', p_id::text, jsonb_build_object('estado', p_status));
end;
$$;

create function public.admin_set_error(p_fingerprint text, p_status text, p_note text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_master_admin();
  update public.app_error_groups
  set status = p_status, note = nullif(left(trim(p_note), 2000), ''),
      reappeared = case when p_status = 'corregido' then false else reappeared end
  where fingerprint = p_fingerprint;
  insert into public.admin_actions (actor_id, action, target_type, target_id, detail)
  values (auth.uid(), 'estado_error', 'error', p_fingerprint, jsonb_build_object('estado', p_status));
end;
$$;

-- ── Conservación: 12 meses (informes de problemas, 24) ──────────────────────────────────────────────────
create function public.purge_usage_logs() returns void
language sql security definer set search_path = '' as $$
  delete from public.app_events where last_at < now() - interval '12 months';
  delete from public.app_errors where occurred_at < now() - interval '12 months';
  delete from public.app_error_groups where last_at < now() - interval '12 months';
  delete from public.site_visits where occurred_at < now() - interval '12 months';
  delete from public.problem_reports where created_at < now() - interval '24 months';
$$;
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('purge_usage_logs', '30 6 * * 0', 'select public.purge_usage_logs()');
  end if;
end $$;

-- ── Permisos ────────────────────────────────────────────────────────────────
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as firma, p.proname as nombre
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      '_log_app_event', '_trg_log_rows', '_trg_log_project', '_own_scope', '_require_master_admin', 'purge_usage_logs',
      'log_event', 'report_problem', 'log_client_error', 'log_visit',
      'admin_pending', 'admin_usage', 'admin_activity', 'admin_list_projects', 'admin_open_project', 'admin_list_problems',
      'admin_list_errors', 'admin_traffic', 'admin_list_actions', 'admin_extend_trial', 'admin_add_note',
      'admin_review_project', 'admin_set_problem', 'admin_set_error')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.firma);
    if f.nombre not in ('_log_app_event', '_trg_log_rows', '_trg_log_project', '_own_scope', '_require_master_admin', 'purge_usage_logs') then
      execute format('grant execute on function %s to authenticated', f.firma);
    end if;
    if f.nombre = 'log_visit' then
      execute format('grant execute on function %s to anon', f.firma);
    end if;
  end loop;
end $$;
