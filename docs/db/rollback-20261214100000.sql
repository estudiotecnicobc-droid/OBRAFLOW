-- Reversión de 20261214100000_planificacion_datos_historicos.sql
-- BORRA la línea base, las mediciones y los certificados guardados. Solo con OK de Gonzalo.
-- budget_items.progress queda con el último valor que haya dejado record_progress.
begin;
drop function if exists public.void_certificate(uuid, text);
drop function if exists public.approve_certificate(uuid);
drop function if exists public.issue_certificate(uuid, date, date, uuid, jsonb);
drop function if exists public.preview_certificate(uuid, date, jsonb);
drop function if exists public.certificate_lines(uuid, date, jsonb);
drop function if exists public.record_progress(uuid, date, text, numeric, text, uuid, text);
drop function if exists public.create_project_baseline(uuid, text, text, jsonb, jsonb, jsonb);
drop table if exists public.project_certificate_items;
drop table if exists public.project_certificates;
drop table if exists public.progress_entries;
drop table if exists public.project_baseline_items;
drop table if exists public.project_baselines;
drop function if exists public.progress_at(uuid, date);
drop function if exists public.planificacion_bloquear_cambios();
drop function if exists public.planificacion_exigir_admin(uuid);
drop function if exists public.planificacion_exigir_editor(uuid);
drop function if exists public.obra_hoy();
alter table public.projects drop constraint if exists projects_id_org_key;
delete from supabase_migrations.schema_migrations where version = '20261214100000';
commit;
