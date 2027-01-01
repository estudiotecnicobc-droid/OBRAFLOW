-- El uso se registra solo con la política aceptada. Corre después de 30_uso_revision.sql.
\set ON_ERROR_STOP 1
set client_min_messages = warning;
do $$ begin
  if exists (select 1 from public.app_events) then raise exception 'FALLA: quedó actividad sin aceptación'; end if;
  if exists (select 1 from public.app_errors where user_id is not null) then raise exception 'FALLA: quedaron errores con usuario'; end if;
end $$;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
select public.log_event('pantalla', '{"detalle":"budget"}');
update public.budget_items set quantity = 20 where project_id = '00000000-0000-0000-0000-0000000001a3';
select public.log_client_error('Sin aceptar', 'error', null, 'budget', null, null, '00000000-0000-0000-0000-00000000000a');
do $$ begin
  begin perform public.accept_privacy('1.0'); raise exception 'FALLA: aceptó una versión vieja'; exception when invalid_parameter_value then null; end;
  begin perform 1 from public.privacy_acceptances; raise exception 'FALLA: leyó aceptaciones'; exception when insufficient_privilege then null; end;
  begin perform public.admin_privacy_status(); raise exception 'FALLA: común leyó el estado'; exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if exists (select 1 from public.app_events) then raise exception 'FALLA: registró sin aceptación'; end if;
  if not exists (select 1 from public.app_errors e join public.app_error_groups g using (fingerprint)
                 where g.message = 'Sin aceptar' and e.user_id is null and e.organization_id is null) then
    raise exception 'FALLA: el error sin aceptación no quedó anónimo';
  end if;
end $$;

set role anon;
set request.jwt.claim.sub = '';
do $$ begin
  begin perform public.accept_privacy('1.1'); raise exception 'FALLA: anónimo aceptó'; exception when insufficient_privilege then null; end;
end $$;
reset role;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
select public.accept_privacy('1.1');
select public.accept_privacy('1.1');
select public.log_event('pantalla', '{"detalle":"budget"}');
update public.budget_items set quantity = 21 where project_id = '00000000-0000-0000-0000-0000000001a3';
select public.log_client_error('Con aceptación');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
do $$ declare s jsonb := public.admin_privacy_status(); begin
  if (s->>'aceptaron')::int <> 1 or (s->>'usuarios')::int <> 4 or not s->'obras_con_aceptacion' ? '00000000-0000-0000-0000-0000000001a3' then
    raise exception 'FALLA estado: %', s;
  end if;
end $$;
reset role;
do $$ begin
  if (select count(*) from public.app_events) <> 2 then raise exception 'FALLA: no registró con aceptación'; end if;
  if not exists (select 1 from public.app_errors where user_id = '00000000-0000-0000-0000-0000000000c1') then raise exception 'FALLA: error sin usuario'; end if;
end $$;

begin;
\i ../../rollback/20270102100000_revertir_aceptacion_privacidad.sql
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select public.log_event('pantalla', '{"detalle":"rollback"}');
reset role;
do $$ begin if not exists (select 1 from public.app_events where props->>'detalle' = 'rollback') then raise exception 'FALLA rollback'; end if; end $$;
rollback;
select 'OK 40_aceptacion_privacidad';
