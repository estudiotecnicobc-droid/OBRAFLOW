do $$ begin
  assert (select count(*) from public.master_tasks where code in ('HA_COLUMNA', 'AAC') and is_active) = 2, 'la reversión reactiva solo lo que retiró la migración';
  assert (select count(*) from public.master_tasks where source_metadata->>'version' = '2026-12-obra-gruesa' and is_active) = 0, 'la reversión saca lo nuevo del catálogo';
  assert (select count(*) from public.master_tasks where code like 'OF-STF-%' and is_active) = 7, 'la reversión no toca steel frame';
end $$;
