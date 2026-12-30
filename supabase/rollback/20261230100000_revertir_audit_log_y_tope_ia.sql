-- Revierte 20261230100000. Vuelve a dejar que el cliente escriba en audit_log: usar solo ante una falla grave.
-- Con el código nuevo publicado, el asistente de precios queda en 503 hasta reponer consume_ai_quota.
drop function if exists public.consume_ai_quota();
drop table if exists public.ai_usage_daily;
grant all on table public.audit_log to anon, authenticated;
create policy audit_log_insert_own on public.audit_log
  for insert to authenticated with check (actor_id = auth.uid());
