do $$ begin
  assert (select count(*) from public.master_tasks where source_metadata->>'version' = '2026-12-instalaciones' and is_active) = 0, 'la reversión saca lo nuevo del catálogo';
  assert (select count(*) from public.master_tasks where source_metadata->>'version' in ('2026-12-obra-gruesa', '2026-12-refacciones') and is_active) = 133, 'la reversión no toca las tandas anteriores';
end $$;
