-- Revierte 20261229120000_personal_por_obra_y_tarea.sql. Borra el personal cargado y sus asignaciones.
begin;
drop table if exists public.project_task_staff;
drop table if exists public.project_staff;
drop table if exists public.staff;
delete from supabase_migrations.schema_migrations where version = '20261229120000';
commit;
