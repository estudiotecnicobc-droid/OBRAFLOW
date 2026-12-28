do $$ begin
  assert (select count(*) from public.master_tasks where organization_id is null and code in ('OF-EST-211', 'OF-EST-228') and technical_sheet is null) = 2, 'la reversión deja las dos tareas sin ficha';
  assert (select count(*) from public.master_tasks where organization_id is null and technical_sheet->>'esquema3d' is not null) = 23, 'la reversión no toca las demás fichas';
end $$;
