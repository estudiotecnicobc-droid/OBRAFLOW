-- El uso asociado a una cuenta se registra solo si la persona aceptó la política de privacidad vigente.
-- Sin aceptación: no se guarda actividad, y los errores técnicos quedan sin usuario, empresa ni obra.
-- Al subir la versión: cambiarla acá, en src/features/legal/privacyVersion.ts y en src/content/legal/privacidad.md.
-- Requiere 20270101100000. Rollback: supabase/rollback/20270102100000_revertir_aceptacion_privacidad.sql

create table public.privacy_acceptances (
  user_id uuid not null references auth.users(id) on delete cascade,
  version text not null,
  accepted_at timestamptz not null default now(),
  primary key (user_id, version)
);
alter table public.privacy_acceptances enable row level security;
revoke all on public.privacy_acceptances from public, anon, authenticated;

create function public._privacy_version() returns text
language sql immutable set search_path = '' as $$ select '1.1'::text $$;

create function public._accepted_privacy(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.privacy_acceptances a where a.user_id = p_user and a.version = public._privacy_version());
$$;

create function public.accept_privacy(p_version text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_version is distinct from public._privacy_version() then
    raise exception 'La versión de la política no es la vigente.' using errcode = '22023';
  end if;
  insert into public.privacy_acceptances (user_id, version) values (auth.uid(), p_version) on conflict do nothing;
end;
$$;

create or replace function public._log_app_event(p_event text, p_org uuid, p_project uuid, p_n integer, p_props jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_id bigint;
begin
  if v_user is null or coalesce(p_n, 0) <= 0 or public.is_master_admin() or not public._accepted_privacy(v_user) then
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

create or replace function public.log_client_error(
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
  v_user uuid := case when public._accepted_privacy(auth.uid()) then auth.uid() end;
  v_fp text;
  v_org uuid;
  v_prj uuid;
begin
  if auth.uid() is null or v_msg = '' then return; end if;
  -- Tope por usuario; los errores sin usuario comparten un tope general.
  if (select count(*) from public.app_errors e where e.user_id is not distinct from v_user and e.occurred_at > now() - interval '1 day')
     >= (case when v_user is null then 500 else 50 end) then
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
  if v_user is not null then
    select s.org, s.prj into v_org, v_prj from public._own_scope(p_org, p_project) s;
  end if;
  insert into public.app_errors (fingerprint, user_id, organization_id, project_id, screen, browser, app_version, stack)
  values (v_fp, v_user, v_org, v_prj, left(p_screen, 60), left(p_browser, 300), left(p_version, 40), left(p_stack, 2000));
end;
$$;

-- Para el panel: cuántos usuarios aceptaron y qué obras son de una cuenta cuyo dueño aceptó.
create function public.admin_privacy_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._require_master_admin();
  return jsonb_build_object(
    'version', public._privacy_version(),
    'usuarios', (select count(*) from auth.users),
    'aceptaron', (select count(*) from auth.users u where public._accepted_privacy(u.id)),
    'obras_con_aceptacion', (
      select coalesce(jsonb_agg(p.id), '[]'::jsonb) from public.projects p
      where exists (select 1 from public.organization_members m
                    where m.organization_id = p.organization_id and m.role = 'owner' and public._accepted_privacy(m.user_id)))
  );
end;
$$;

revoke all on function public._privacy_version(), public._accepted_privacy(uuid), public.accept_privacy(text), public.admin_privacy_status()
  from public, anon, authenticated;
grant execute on function public.accept_privacy(text), public.admin_privacy_status() to authenticated;

-- Lo registrado antes de pedir la aceptación: se borra la actividad y se desvinculan los errores.
delete from public.app_events e where not public._accepted_privacy(e.user_id);
update public.app_errors set user_id = null, organization_id = null, project_id = null
where user_id is not null and not public._accepted_privacy(user_id);
