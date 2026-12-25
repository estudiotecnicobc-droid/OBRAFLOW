do $$
declare c text;
begin
  assert (select count(*) from public.master_tasks where source_metadata->>'version' = '2026-12-pintura' and is_active and organization_id is null) = 18, 'son 18 APU y no se duplican al repetir';
  assert (select count(*) from public.resources where code in ('OF-M-ACI', 'OF-M-FGA', 'OF-M-PHV', 'OF-M-TRP') and is_active) = 4, 'son 4 insumos y no se duplican al repetir';
  assert (select base_cost from public.resources where code = 'OF-S-SIL') = 450000, 'no cambia los insumos que ya estaban';
  assert (select count(*) from public.master_tasks t where t.organization_id is null and t.is_active
          group by lower(trim(t.name)) having count(*) > 1 limit 1) is null, 'no hay dos tareas activas con el mismo nombre';
  assert (select count(*) from public.master_tasks where source_metadata->>'version' = '2026-12-pintura'
          and (coalesce(description, '') = '' or coalesce(specifications, '') = '')) = 0, 'alcance cargado';
  select string_agg(code || ' ' || round(costo), ', ') into c from (
    select t.code, sum(case when r.type = 'LABOR' then y.quantity * 9 / t.daily_yield * r.base_cost else y.quantity * r.base_cost end) costo
      from public.master_tasks t join public.catalog_task_yields y on y.master_task_id = t.id join public.resources r on r.id = y.resource_id
     where t.source_metadata->>'version' = '2026-12-pintura' group by t.id, t.code) x where costo not between 400 and 40000;
  assert c is null, 'costo fuera de rango: ' || c;
end $$;
