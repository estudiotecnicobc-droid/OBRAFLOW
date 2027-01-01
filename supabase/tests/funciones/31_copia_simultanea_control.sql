\set ON_ERROR_STOP 1
do $$
declare v_tareas int; v_incompletas int; v_insumos int; v_catalogos int;
begin
  select count(*), count(*) filter (where (select count(*) from public.catalog_task_yields y where y.master_task_id = t.id) <> 3)
    into v_tareas, v_incompletas
  from public.master_tasks t where t.organization_id::text = '00000000-0000-0000-0000-00000000000b' and t.code like 'SIM-T%';
  select count(*) into v_insumos from public.resources
  where organization_id::text = '00000000-0000-0000-0000-00000000000b' and code like 'SIM-R%';
  select count(*) into v_catalogos from public.catalogs where organization_id::text = '00000000-0000-0000-0000-00000000000b';
  if (v_tareas, v_incompletas, v_insumos, v_catalogos) is distinct from (12, 0, 3, 1) then
    raise exception 'Copia simultánea: % tareas de 12, % incompletas, % insumos de 3, % catálogos de 1',
      v_tareas, v_incompletas, v_insumos, v_catalogos;
  end if;
end $$;
\echo 'Copia simultánea de 12 APU con insumos en común: completa, sin repetidos.'
