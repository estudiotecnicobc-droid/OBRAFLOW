create or replace function pg_temp.q(t text, r text) returns numeric language sql as
$$ select y.quantity from public.catalog_task_yields y join public.master_tasks m on m.id = y.master_task_id join public.resources x on x.id = y.resource_id where m.code = t and x.code = r $$;
do $$ begin
  -- Cambios de composición
  assert pg_temp.q('OF-ZOC-001', 'OF-M-ADC') is null and pg_temp.q('OF-ZOC-001', 'OF-M-FIJ') = 1;
  assert pg_temp.q('OF-VEN-002', 'OF-M-CU') is null and pg_temp.q('OF-AAC-101', 'OF-M-CU') = 3 and pg_temp.q('OF-VEN-003', 'OF-M-CU') = 4;
  assert pg_temp.q('OF-FUN-003', 'OF-E-VIB') = 0.15;
  -- Lo que va en otra tarea no se agrega acá
  assert pg_temp.q('OF-EXC-202', 'OF-M-PUN') is null and pg_temp.q('OF-FUN-202', 'OF-M-PUN') is null, 'el apuntalamiento va aparte';
  -- 3 %: igual al 3 % de la mano de obra UOCRA; ni gremios ni doble cargo
  assert abs(pg_temp.q('OF-MAM-101', 'OF-M-HMO') * 450.62 - 0.03 * (5914 + 6954) * 2.16 * 9 / 8.1818) < 1, 'no es el 3 %';
  assert pg_temp.q('OF-PIN-104', 'OF-M-HMO') is null, 'los gremios ponen sus herramientas';
  assert pg_temp.q('OF-DMT-017', 'OF-M-HMO') is null, 'ya lleva herramientas menores';
  assert (select count(distinct base_cost) = 1 and max(base_cost) = 4717 from public.resources where code in ('OF-M-ZOC', 'OF-M-ZMD'));
  assert (select count(*) from public.catalog_task_yields) = (select count(distinct (master_task_id, resource_id)) from public.catalog_task_yields), 'insumo repetido';
end $$;
