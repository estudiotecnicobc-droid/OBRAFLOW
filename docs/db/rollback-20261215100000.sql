-- Reversión de 20261215100000_planificacion_capa_de_tareas.sql
-- BORRA los planes de tareas, su avance y las líneas base tomadas desde el plan. Solo con OK de Gonzalo.
-- Después de esta, si hace falta, docs/db/rollback-20261214100000.sql deshace la 20261214100000.
-- budget_items.progress queda con el último valor que haya dejado record_task_progress.
begin;
drop function if exists public.create_project_baseline_from_plan(uuid, text, text, integer, jsonb, jsonb, jsonb);
drop function if exists public.record_task_progress(uuid, date, text, numeric, text, uuid, text, boolean);
drop function if exists public.item_progress_from_tasks(uuid, date);
drop function if exists public.save_project_plan(uuid, integer, jsonb, jsonb, jsonb, jsonb);
drop trigger if exists trg_exigir_baseline_de_plan on public.project_baselines;
drop function if exists public.planificacion_exigir_baseline_de_plan();
-- Las líneas base fijadas desde el plan no tienen sentido sin él. Son registros
-- históricos protegidos: se suspende la protección solo para borrarlas.
alter table public.project_baseline_items disable trigger trg_bloquear_cambios;
alter table public.project_baselines disable trigger trg_bloquear_cambios;
delete from public.project_baseline_items where baseline_id in (select id from public.project_baselines where plan_revision is not null);
delete from public.project_baselines where plan_revision is not null;
alter table public.project_baselines enable trigger trg_bloquear_cambios;
alter table public.project_baseline_items enable trigger trg_bloquear_cambios;
drop table if exists public.project_baseline_allocations;
drop table if exists public.project_baseline_tasks;
drop function if exists public.task_progress_at(uuid, date);
drop table if exists public.task_progress_entries;
drop table if exists public.project_task_dependencies;
drop table if exists public.project_plan_exclusions;
drop table if exists public.project_task_allocations;
drop table if exists public.project_tasks;
drop table if exists public.project_plans;
alter table public.project_baselines drop column if exists plan_revision;
alter table public.project_baseline_items drop constraint if exists project_baseline_items_planned_dates;
alter table public.project_baseline_items drop column if exists schedule_status;
alter table public.project_baseline_items alter column start_date set not null;
alter table public.project_baseline_items alter column end_date set not null;
alter table public.project_baseline_items alter column duration_days set not null;
alter table public.budget_items drop constraint if exists budget_items_id_project_org_key;
delete from supabase_migrations.schema_migrations where version = '20261215100000';
commit;
