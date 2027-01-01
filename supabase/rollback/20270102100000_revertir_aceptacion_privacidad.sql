-- Revierte 20270102100000_aceptacion_privacidad.sql: vuelve a registrar el uso sin mirar la aceptación y borra
-- el registro de quién aceptó (exportar privacy_acceptances antes). No recupera la actividad borrada.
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

drop function public.admin_privacy_status();
drop function public.accept_privacy(text);
drop function public._accepted_privacy(uuid);
drop function public._privacy_version();
drop table public.privacy_acceptances;
