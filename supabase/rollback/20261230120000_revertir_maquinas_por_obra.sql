-- Revierte 20261230120000_maquinas_por_obra.sql. Borra las máquinas marcadas y lo elegido en cada obra:
-- los presupuestos vuelven a contar todo como alquilado.
begin;
drop table if exists public.project_equipment;
drop table if exists public.company_equipment;
delete from supabase_migrations.schema_migrations where version = '20261230120000';
commit;
