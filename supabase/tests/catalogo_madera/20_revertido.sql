do $$ begin
  assert (select count(*) from antes a join public.master_tasks t on t.organization_id is null and t.code = a.code
           where (t.description, t.specifications, t.daily_yield) is distinct from (a.description, a.specifications, a.daily_yield)
              or a.usa is distinct from (select string_agg(r.code || ' x ' || trim_scale(y.quantity), ', ' order by r.code)
                   from public.catalog_task_yields y join public.resources r on r.id = y.resource_id where y.master_task_id = t.id)) = 0, 'la reversión deja todo como estaba';
  assert (select count(*) from public.resources where code = 'OF-WDF-M01' and is_active) = 0, 'el insumo nuevo queda inactivo';
end $$;
