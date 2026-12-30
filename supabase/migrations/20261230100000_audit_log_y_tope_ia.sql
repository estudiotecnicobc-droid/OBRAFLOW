-- 1. audit_log: el cliente deja de escribir. Las filas las cargan solo los triggers del catálogo
--    (audit_master_catalog, security definer). Sigue leyéndolo solo el administrador del sistema.
-- 2. Tope diario de consultas al asistente de precios con IA (api/market-prices.ts).
-- Aplicar ANTES de publicar el código: sin consume_ai_quota el asistente responde 503.
-- Reversión: supabase/rollback/20261230100000_revertir_audit_log_y_tope_ia.sql

-- 1. audit_log
drop policy if exists audit_log_insert_own on public.audit_log;
revoke all on table public.audit_log from public, anon, authenticated;
grant select on table public.audit_log to authenticated;

-- 2. Tope de IA
create table public.ai_usage_daily (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null,
  calls   integer not null default 0 check (calls >= 0),
  primary key (user_id, day)
);
create index ai_usage_daily_day_idx on public.ai_usage_daily (day);
alter table public.ai_usage_daily enable row level security;
revoke all on table public.ai_usage_daily from public, anon, authenticated;
grant select on table public.ai_usage_daily to authenticated;
create policy ai_usage_daily_select on public.ai_usage_daily
  for select to authenticated using (user_id = auth.uid() or public.is_master_admin());

-- Descuenta una consulta de quien llama. Tope por usuario y tope de toda la plataforma, por día de Argentina.
create function public.consume_ai_quota()
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_user_limit   constant integer := 20;
  c_global_limit constant integer := 300;
  v_user  uuid := auth.uid();
  v_day   date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  v_calls integer;
begin
  if v_user is null then
    raise exception 'No autenticado' using errcode = '42501';
  end if;

  -- Una consulta a la vez: si no, dos pedidos simultáneos pasan el mismo tope.
  perform pg_advisory_xact_lock(hashtext('consume_ai_quota'));

  if (select coalesce(sum(u.calls), 0) from public.ai_usage_daily u where u.day = v_day) >= c_global_limit then
    return json_build_object('allowed', false, 'reason', 'global_limit');
  end if;

  insert into public.ai_usage_daily as u (user_id, day, calls) values (v_user, v_day, 1)
  on conflict (user_id, day) do update set calls = u.calls + 1 where u.calls < c_user_limit
  returning u.calls into v_calls;

  if v_calls is null then
    return json_build_object('allowed', false, 'reason', 'user_limit');
  end if;
  return json_build_object('allowed', true, 'remaining', c_user_limit - v_calls);
end;
$$;
revoke all on function public.consume_ai_quota() from public, anon;
grant execute on function public.consume_ai_quota() to authenticated;
