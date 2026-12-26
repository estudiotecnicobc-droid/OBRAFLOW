do $$
declare c text;
begin
  assert (select count(*) from public.master_tasks where organization_id is null and is_active and source_metadata->>'version' = '2026-12-detalles') = 3, 'son 3 tareas y no se duplican al repetir';
  assert (select string_agg(t.code || ' ' || (select count(*) from public.catalog_task_yields y where y.master_task_id = t.id), ', ' order by t.code)
            from public.master_tasks t where t.source_metadata->>'version' = '2026-12-detalles') = 'OF-CAR-204 5, OF-CUB-213 3, OF-TAB-201 9', 'cada tarea tiene todos sus insumos';

  select string_agg(code || ' ' || round(costo), ', ' order by code) into c from (
    select t.code, sum(case when r.type = 'LABOR' then y.quantity * 9 / t.daily_yield * r.base_cost * (1 + coalesce(r.social_charges_pct, 0) / 100)
                            else y.quantity * r.base_cost end) costo
      from public.master_tasks t join public.catalog_task_yields y on y.master_task_id = t.id join public.resources r on r.id = y.resource_id
     where t.source_metadata->>'version' = '2026-12-detalles' group by t.code) s
   where (code = 'OF-TAB-201' and costo not between 25000 and 55000) or (code = 'OF-CAR-204' and costo not between 6000 and 16000)
      or (code = 'OF-CUB-213' and costo not between 1200 and 4000);
  assert c is null, 'costo fuera de rango: ' || c;

  assert (select count(*) from public.master_tasks where organization_id is null and technical_sheet->>'esquema3d' is not null) = 23, 'todas las tareas de las quince fichas tienen vista 3D';
  assert (select count(*) from public.master_tasks where technical_sheet->>'esquema3d' is not null
           and (technical_sheet->>'esquema3d' <> '/catalogo/fichas/3d/' || lower(technical_sheet->>'ficha') || '.svg'
                or technical_sheet->>'esquemaSvg' not like '<svg xmlns=%' or jsonb_array_length(technical_sheet->'notas') = 0)) = 0, 'ruta 3D, esquema y notas cargados';
  assert (select technical_sheet->>'ficha' from public.master_tasks where organization_id is null and code = 'OF-MAM-107') = 'MAM-POR', 'ficha del muro portante';
  assert (select string_agg(code || ' ' || (technical_sheet->>'ficha'), ', ' order by code) from public.master_tasks
           where organization_id is null and code in ('OF-EST-208', 'OF-FUN-004', 'OF-FUN-005', 'OF-MAM-102')) = 'OF-EST-208 HA-EPS, OF-FUN-004 MAM-POR18, OF-FUN-005 HA-BAS, OF-MAM-102 MAM-COM30', 'cada ficha nueva en su tarea';
  assert (select technical_sheet->>'ficha' from public.master_tasks where organization_id is null and code = 'OF-AIS-201') = 'MAM-CAP', 'el cajón hidrófugo muestra su ficha';
  assert (select count(*) from public.master_tasks where technical_sheet->>'ficha' = 'PIS-CAR' and technical_sheet->>'esquemaSvg' = '<svg viejo/>') = 1, 'no toca las demás fichas';
end $$;
