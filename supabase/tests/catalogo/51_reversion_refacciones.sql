do $$ begin
  assert (select count(*) from public.master_tasks where source_metadata->>'version' = '2026-12-refacciones' and is_active) = 0, 'la reversión saca lo nuevo del catálogo';
  assert (select count(*) from public.master_tasks where source_metadata->>'version' = '2026-12-obra-gruesa' and is_active) = 70, 'la reversión no toca obra gruesa';
end $$;
