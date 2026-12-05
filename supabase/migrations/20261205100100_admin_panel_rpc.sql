-- Panel de administración (F1): funciones de solo lectura para master_admin.
--
-- Todas: SECURITY DEFINER (leen auth.users y datos de todas las empresas), search_path vacío y,
-- como primera instrucción, rechazo con 42501 si quien llama no es master_admin.
-- Ejecución revocada a public/anon; otorgada solo a authenticated.
-- Devuelven metadatos y conteos: nunca montos ni contenido de presupuestos.
--
-- Las obras de ejemplo se reconocen por el nombre que les pone la app
-- (src/features/demo/demoHouse.ts → DEMO_NAME = 'Casa de ejemplo — vivienda PB 70 m²').
-- Depende de 20261205100000_profiles_system_role_guard.sql (sin ella, cualquiera podía volverse master_admin).
-- Rollback: supabase/rollback/20261205100100_revertir_admin_panel_rpc.sql

-- ── Resumen ─────────────────────────────────────────────────────────────────
create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz constant text := 'America/Argentina/Buenos_Aires';
  v_result jsonb;
begin
  if not public.is_master_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  with
  u as (
    select au.id, au.created_at, au.last_sign_in_at, au.email_confirmed_at
    from auth.users au
  ),
  obras as (
    select p.id, p.organization_id, p.created_at, (p.name like 'Casa de ejemplo%') as es_demo
    from public.projects p
  ),
  items_por_obra as (
    select bi.project_id, count(*) as n
    from public.budget_items bi
    group by bi.project_id
  ),
  usuario_obra as (
    select m.user_id, o.id as obra_id, o.es_demo, coalesce(i.n, 0) as items
    from public.organization_members m
    join obras o on o.organization_id = m.organization_id
    left join items_por_obra i on i.project_id = o.id
  ),
  semanas as (
    select gs::date as semana
    from generate_series(
      date_trunc('week', now() at time zone v_tz) - interval '11 weeks',
      date_trunc('week', now() at time zone v_tz),
      interval '1 week'
    ) gs
  )
  select jsonb_build_object(
    'generado', now(),
    'usuarios_total',  (select count(*) from u),
    'altas_7d',        (select count(*) from u where u.created_at >= now() - interval '7 days'),
    'altas_30d',       (select count(*) from u where u.created_at >= now() - interval '30 days'),
    'ingresos_1d',     (select count(*) from u where u.last_sign_in_at >= now() - interval '1 day'),
    'ingresos_7d',     (select count(*) from u where u.last_sign_in_at >= now() - interval '7 days'),
    'ingresos_30d',    (select count(*) from u where u.last_sign_in_at >= now() - interval '30 days'),
    'cuentas_total',   (select count(*) from public.organizations),
    'cuentas_con_obra_propia', (select count(distinct o.organization_id) from obras o where not o.es_demo),
    'obras_total',     (select count(*) from obras o where not o.es_demo),
    'obras_30d',       (select count(*) from obras o where not o.es_demo and o.created_at >= now() - interval '30 days'),
    'obras_ejemplo',   (select count(*) from obras o where o.es_demo),
    'items_presupuesto_total', (
      select count(*) from public.budget_items bi
      join obras o on o.id = bi.project_id
      where not o.es_demo
    ),
    'trials_vigentes', (
      select count(*) from public.organization_subscriptions s
      where s.status = 'trialing' and s.trial_ends_at >= now()
    ),
    'trials_vencen_7d', (
      select count(*) from public.organization_subscriptions s
      where s.status = 'trialing' and s.trial_ends_at >= now() and s.trial_ends_at < now() + interval '7 days'
    ),
    'trials_vencidos', (
      select count(*) from public.organization_subscriptions s
      where s.status = 'trialing' and s.trial_ends_at < now()
    ),
    'suscripciones_pagas', (
      select count(*) from public.organization_subscriptions s where s.status = 'active'
    ),
    'altas_por_semana', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'semana', sm.semana,
        'altas', (select count(*) from u
                  where date_trunc('week', u.created_at at time zone v_tz)::date = sm.semana)
      ) order by sm.semana), '[]'::jsonb)
      from semanas sm
    ),
    'embudo', jsonb_build_object(
      'registrados',      (select count(*) from u),
      'email_confirmado', (select count(*) from u where u.email_confirmed_at is not null),
      'con_obra_propia',  (select count(distinct uo.user_id) from usuario_obra uo where not uo.es_demo),
      'con_10_items',     (select count(distinct uo.user_id) from usuario_obra uo where not uo.es_demo and uo.items >= 10)
    )
  ) into v_result;

  return v_result;
end;
$$;

-- ── Usuarios ────────────────────────────────────────────────────────────────
create or replace function public.admin_list_users()
returns table (
  user_id uuid,
  email text,
  full_name text,
  has_profile boolean,
  system_role text,
  organization_id uuid,
  organization_name text,
  cuentas integer,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  email_confirmed boolean,
  obras integer,
  obras_ejemplo integer,
  items_presupuesto integer,
  subscription_status text,
  trial_ends_at timestamptz,
  trial_vencido boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.is_master_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  with
  mem as (
    select m.user_id as uid, m.organization_id as oid, m.created_at as desde
    from public.organization_members m
  ),
  obra_stats as (
    select mem.uid,
           count(distinct pr.id) filter (where pr.name not like 'Casa de ejemplo%') as obras,
           count(distinct pr.id) filter (where pr.name like 'Casa de ejemplo%')     as obras_ejemplo
    from mem
    join public.projects pr on pr.organization_id = mem.oid
    group by mem.uid
  ),
  item_stats as (
    select mem.uid, count(bi.id) as items
    from mem
    join public.projects pr on pr.organization_id = mem.oid and pr.name not like 'Casa de ejemplo%'
    join public.budget_items bi on bi.project_id = pr.id
    group by mem.uid
  ),
  cuenta_principal as (
    select au.id as uid,
           coalesce(
             p.default_organization_id,
             (select mem.oid from mem where mem.uid = au.id order by mem.desde limit 1)
           ) as oid
    from auth.users au
    left join public.profiles p on p.id = au.id
  )
  select
    au.id,
    au.email::text,
    p.full_name,
    p.id is not null,
    coalesce(p.system_role, 'user'),
    cp.oid,
    o.name,
    (select count(*)::integer from mem where mem.uid = au.id),
    au.created_at,
    au.last_sign_in_at,
    au.email_confirmed_at is not null,
    coalesce(os.obras, 0)::integer,
    coalesce(os.obras_ejemplo, 0)::integer,
    coalesce(it.items, 0)::integer,
    s.status,
    s.trial_ends_at,
    coalesce(s.status = 'trialing' and s.trial_ends_at < now(), false)
  from auth.users au
  left join public.profiles p                  on p.id = au.id
  left join cuenta_principal cp                on cp.uid = au.id
  left join public.organizations o             on o.id = cp.oid
  left join public.organization_subscriptions s on s.organization_id = cp.oid
  left join obra_stats os                      on os.uid = au.id
  left join item_stats it                      on it.uid = au.id
  order by au.created_at desc;
end;
$$;

-- ── Cuentas (empresas) ──────────────────────────────────────────────────────
create or replace function public.admin_list_organizations()
returns table (
  organization_id uuid,
  name text,
  created_at timestamptz,
  miembros integer,
  owner_email text,
  plan_id text,
  subscription_status text,
  trial_ends_at timestamptz,
  trial_vencido boolean,
  obras integer,
  obras_ejemplo integer,
  items_presupuesto integer,
  ultima_actividad timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.is_master_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  with
  miembros as (
    select m.organization_id as oid, count(*) as n
    from public.organization_members m
    group by m.organization_id
  ),
  duenio as (
    select distinct on (m.organization_id) m.organization_id as oid, au.email::text as email
    from public.organization_members m
    join auth.users au on au.id = m.user_id
    where m.role = 'owner'
    order by m.organization_id, m.created_at
  ),
  obra_stats as (
    select pr.organization_id as oid,
           count(*) filter (where pr.name not like 'Casa de ejemplo%') as obras,
           count(*) filter (where pr.name like 'Casa de ejemplo%')     as obras_ejemplo,
           max(pr.updated_at) as ult_obra
    from public.projects pr
    group by pr.organization_id
  ),
  item_stats as (
    select bi.organization_id as oid,
           count(*) filter (where pr.name not like 'Casa de ejemplo%') as items,
           max(bi.updated_at) as ult_item
    from public.budget_items bi
    join public.projects pr on pr.id = bi.project_id
    group by bi.organization_id
  )
  select
    o.id,
    o.name,
    o.created_at,
    coalesce(mi.n, 0)::integer,
    d.email,
    s.plan_id,
    s.status,
    s.trial_ends_at,
    coalesce(s.status = 'trialing' and s.trial_ends_at < now(), false),
    coalesce(os.obras, 0)::integer,
    coalesce(os.obras_ejemplo, 0)::integer,
    coalesce(it.items, 0)::integer,
    nullif(greatest(coalesce(os.ult_obra, '-infinity'), coalesce(it.ult_item, '-infinity')), '-infinity'::timestamptz)
  from public.organizations o
  left join miembros mi                          on mi.oid = o.id
  left join duenio d                             on d.oid = o.id
  left join public.organization_subscriptions s  on s.organization_id = o.id
  left join obra_stats os                        on os.oid = o.id
  left join item_stats it                        on it.oid = o.id
  order by o.created_at desc;
end;
$$;

-- ── Salud de los datos ──────────────────────────────────────────────────────
create or replace function public.admin_health()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not public.is_master_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'usuarios_sin_perfil', coalesce((
      select jsonb_agg(jsonb_build_object('id', au.id, 'email', au.email, 'created_at', au.created_at) order by au.created_at)
      from auth.users au
      where not exists (select 1 from public.profiles p where p.id = au.id)
    ), '[]'::jsonb),
    'perfiles_sin_cuenta', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'email', p.email, 'created_at', p.created_at) order by p.created_at)
      from public.profiles p
      where not exists (select 1 from public.organization_members m where m.user_id = p.id)
    ), '[]'::jsonb),
    'cuentas_sin_obra_propia', coalesce((
      select jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'created_at', o.created_at) order by o.created_at)
      from public.organizations o
      where not exists (
        select 1 from public.projects pr
        where pr.organization_id = o.id and pr.name not like 'Casa de ejemplo%'
      )
    ), '[]'::jsonb),
    'cuentas_sin_suscripcion', (
      select count(*) from public.organizations o
      where not exists (select 1 from public.organization_subscriptions s where s.organization_id = o.id)
    ),
    'trials_vencidos_en_trialing', (
      select count(*) from public.organization_subscriptions s
      where s.status = 'trialing' and s.trial_ends_at < now()
    )
  ) into v_result;

  return v_result;
end;
$$;

-- ── Actividad del catálogo general (audit_log) ──────────────────────────────
create or replace function public.admin_catalog_activity(p_desde date default (current_date - 90))
returns table (
  dia date,
  entidad text,
  operacion text,
  cantidad integer,
  actor_email text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.is_master_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  select
    (a.created_at at time zone 'America/Argentina/Buenos_Aires')::date as dia,
    a.entity,
    a.operation,
    count(*)::integer,
    coalesce(au.email::text, '—')
  from public.audit_log a
  left join auth.users au on au.id = a.actor_id
  where a.created_at >= p_desde
  group by 1, a.entity, a.operation, au.email
  order by 1 desc, 4 desc;
end;
$$;

-- ── Permisos ────────────────────────────────────────────────────────────────
revoke all on function public.admin_overview()               from public, anon;
revoke all on function public.admin_list_users()             from public, anon;
revoke all on function public.admin_list_organizations()     from public, anon;
revoke all on function public.admin_health()                 from public, anon;
revoke all on function public.admin_catalog_activity(date)   from public, anon;

grant execute on function public.admin_overview()             to authenticated;
grant execute on function public.admin_list_users()           to authenticated;
grant execute on function public.admin_list_organizations()   to authenticated;
grant execute on function public.admin_health()               to authenticated;
grant execute on function public.admin_catalog_activity(date) to authenticated;
