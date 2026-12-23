do $$
declare
  usa text;
begin
  select string_agg(o.slug || ' ' || t.code || '=' || r.code || ' x ' || trim_scale(y.quantity), ', ' order by o.slug, t.code) into usa
    from public.catalog_task_yields y join public.master_tasks t on t.id = y.master_task_id join public.organizations o on o.id = t.organization_id
    join public.resources r on r.id = y.resource_id and r.organization_id = o.id
   where r.code in ('OF-M-PPM', 'OF-M-CNL', 'OF-M-CPE');
  assert usa = 'copia-1 OF-ABE-004=OF-M-PPM x 1, copia-1 OF-CUB-016=OF-M-CNL x 1.05, copia-1 OF-ELE-107=OF-M-CPE x 1',
    'solo se corrige la copia que nadie modificó: ' || coalesce(usa, 'ninguna');
  assert (select count(*) from public.resources where organization_id is not null and code in ('OF-M-PPM', 'OF-M-CNL', 'OF-M-CPE') and is_active and base_cost > 0) = 3, 'los insumos no se duplican al repetir';
  assert (select count(*) from public.catalog_task_yields y join public.master_tasks t on t.id = y.master_task_id and t.code = 'OF-EXT-106'
          join public.resources r on r.id = y.resource_id where t.organization_id is not null and r.code = 'OF-M-CPA') = 5, 'el césped sigue en su tarea';
end $$;
