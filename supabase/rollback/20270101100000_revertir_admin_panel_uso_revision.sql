-- Revierte 20270101100000_admin_panel_uso_revision.sql. Borra los registros de uso, problemas, errores, visitas,
-- revisiones y acciones de administrador: exportarlos antes si hacen falta. No toca datos de obras ni de empresas.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'purge_usage_logs';
  end if;
end $$;
drop trigger if exists trg_log_project on public.projects;
do $$
declare t record;
begin
  for t in select tgname, tgrelid::regclass as tabla from pg_trigger where tgname like 'trg\_log\_uso\_%' loop
    execute format('drop trigger %I on %s', t.tgname, t.tabla);
  end loop;
end $$;
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as firma from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      '_log_app_event', '_trg_log_rows', '_trg_log_project', '_own_scope', '_require_master_admin', 'purge_usage_logs',
      'log_event', 'report_problem', 'log_client_error', 'log_visit',
      'admin_pending', 'admin_usage', 'admin_activity', 'admin_list_projects', 'admin_open_project', 'admin_list_problems',
      'admin_list_errors', 'admin_traffic', 'admin_list_actions', 'admin_extend_trial', 'admin_add_note',
      'admin_review_project', 'admin_set_problem', 'admin_set_error')
  loop execute format('drop function %s', f.firma); end loop;
end $$;
drop table if exists public.app_errors, public.app_error_groups, public.app_events, public.problem_reports,
  public.site_visits, public.site_visit_salt, public.project_reviews, public.admin_actions;
