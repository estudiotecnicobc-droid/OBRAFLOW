do $$ begin
  assert (select string_agg(code || ' ' || (technical_sheet->>'ficha'), ', ' order by code) from public.master_tasks
           where organization_id is null and technical_sheet->>'ficha' like 'WF-%') = 'OF-EST-211 WF-ENT, OF-EST-228 WF-PAN', 'cada tarea de madera tiene su ficha';
  assert (select count(*) from public.master_tasks where technical_sheet->>'ficha' like 'WF-%'
           and (technical_sheet->>'esquema3d' <> '/catalogo/fichas/3d/' || lower(technical_sheet->>'ficha') || '.svg'
                or technical_sheet->>'esquemaSvg' not like '<svg xmlns=%' or jsonb_array_length(technical_sheet->'notas') = 0)) = 0, 'esquema, vista 3D y notas cargados';
  assert (select count(*) from public.master_tasks where technical_sheet->>'ficha' like 'WF-%' and technical_sheet->'notas'->>0 like 'No aceptado en la Ciudad de Buenos Aires%') = 2, 'aviso de CABA';
  assert (select count(*) from public.master_tasks where organization_id is null and technical_sheet->>'esquema3d' is not null) = 25, 'no toca las demás fichas';
end $$;
