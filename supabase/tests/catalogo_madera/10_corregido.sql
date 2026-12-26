do $$
declare
  usa text;
begin
  select string_agg(r.code || ' x ' || trim_scale(y.quantity), ', ' order by r.code) into usa from public.catalog_task_yields y
    join public.master_tasks t on t.id = y.master_task_id join public.resources r on r.id = y.resource_id where t.organization_id is null and t.code = 'OF-EST-228';
  assert usa = 'OF-GR-AYU x 1, OF-GR-CAR x 1, OF-M-CLA x 0.2, OF-OG-M12 x 4.28, OF-STF-M09 x 0.32, OF-STF-M10 x 0.09, OF-WDF-M01 x 0.42', 'muro: ' || usa;
  select string_agg(r.code || ' x ' || trim_scale(y.quantity), ', ' order by r.code) into usa from public.catalog_task_yields y
    join public.master_tasks t on t.id = y.master_task_id join public.resources r on r.id = y.resource_id where t.organization_id is null and t.code = 'OF-EST-211';
  assert usa = 'OF-GR-AYU x 1, OF-GR-CAR x 1, OF-M-ANC x 1.7, OF-M-CLA x 0.3, OF-M-T26 x 2.8, OF-STF-M06 x 1.08', 'entrepiso: ' || usa;
  assert (select costo from costos where code = 'OF-EST-228') = 38127 and (select costo from costos where code = 'OF-EST-211') = 66349, 'costos corregidos';
  assert (select count(*) from public.resources where code = 'OF-WDF-M01' and is_active and coalesce(pricing_notes, '') <> '') = 1, 'un solo insumo nuevo, con fuente';
  assert (select count(*) from public.master_tasks where code = 'OF-EST-211' and specifications ilike '%hasta unos 3 m%') = 0, 'sin luz de referencia';
  assert (select count(*) from antes a join costos c using (code) where a.costo <> c.costo) = 2, 'ninguna otra tarea cambia de costo';
end $$;
