do $$ begin
  assert (select count(*) from public.catalog_task_yields y join public.master_tasks t on t.id = y.master_task_id and t.organization_id is null
          join public.resources r on r.id = y.resource_id
          where (t.code, r.code) in (('OF-ABE-004', 'OF-M-PPL'), ('OF-CUB-016', 'OF-M-CAN'), ('OF-ELE-107', 'OF-M-CPA'))) = 3, 'la reversión devuelve los insumos anteriores';
  assert (select count(*) from public.resources where code in ('OF-M-PPM', 'OF-M-CNL', 'OF-M-CPE') and is_active) = 0, 'los insumos nuevos quedan inactivos';
end $$;
