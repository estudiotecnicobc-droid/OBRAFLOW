do $$
declare
  usa text;
begin
  assert (select count(*) from public.resources where code in ('OF-M-PPM', 'OF-M-CNL', 'OF-M-CPE') and is_active and coalesce(pricing_notes, '') <> '') = 3, 'son 3 insumos con fuente y no se duplican al repetir';
  select string_agg(t.code || '=' || r.code || ' x ' || trim_scale(y.quantity), ', ' order by t.code, r.code) into usa
    from public.catalog_task_yields y join public.master_tasks t on t.id = y.master_task_id and t.organization_id is null
    join public.resources r on r.id = y.resource_id
   where r.code in ('OF-M-PPM', 'OF-M-CNL', 'OF-M-CPE', 'OF-M-PPL', 'OF-M-CAN', 'OF-M-CPA');
  assert usa = 'OF-ABE-004=OF-M-PPM x 1, OF-CUB-016=OF-M-CNL x 1.05, OF-ELE-107=OF-M-CPE x 1, OF-EXT-106=OF-M-CPA x 1.05, OF-PIN-127=OF-M-PPL x 0.35, OF-SAN-126=OF-M-CAN x 1',
    'cada tarea con su insumo y la misma cantidad: ' || usa;
  assert (select count(*) from public.catalog_task_yields y join public.master_tasks t on t.id = y.master_task_id where t.organization_id is null)
       = (select n from _antes), 'no agrega ni quita renglones';
  assert (select count(*) from public.catalog_task_yields y join public.master_tasks t on t.id = y.master_task_id
          join public.resources r on r.id = y.resource_id where t.organization_id is not null and r.code = 'OF-M-PPL') = 1, 'no toca la copia de la empresa';
end $$;
