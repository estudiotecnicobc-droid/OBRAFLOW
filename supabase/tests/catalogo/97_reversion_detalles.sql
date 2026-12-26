do $$ begin
  assert (select count(*) from public.master_tasks where source_metadata->>'version' = '2026-12-detalles' and is_active) = 0, 'la reversión saca las tres tareas del catálogo';
  assert (select count(*) from public.master_tasks where technical_sheet->>'esquema3d' is not null) = 0, 'la reversión saca las vistas 3D';
  assert (select count(*) from public.master_tasks where organization_id is null and code in ('OF-MAM-107', 'OF-AIS-201', 'OF-MAM-102', 'OF-FUN-004', 'OF-FUN-005', 'OF-EST-208') and technical_sheet is not null) = 0, 'la reversión saca las fichas nuevas';
  assert (select count(*) from public.master_tasks where technical_sheet->>'ficha' = 'HA-COL' and technical_sheet->'datosTecnicos' @> '[{"value": "4 Ø 12 + estribos Ø 6 c/ 15 cm"}]') = 1, 'la reversión repone los datos anteriores';
end $$;
