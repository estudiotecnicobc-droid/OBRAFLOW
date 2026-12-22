do $$ begin
  assert (select count(*) from public.catalog_task_yields y join public.resources r on r.id = y.resource_id
          where r.organization_id is not null and r.code in ('OF-M-PPM', 'OF-M-CNL', 'OF-M-CPE')) = 0, 'las copias vuelven al insumo anterior';
end $$;
