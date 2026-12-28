do $$ begin
  assert not exists ((select org, code, res, q from _comp) except (select * from _antes)), 'la reversión devuelve todo';
  assert not exists (select id, description, specifications from public.master_tasks except select * from _textos), 'y los textos';
  assert (select count(*) from public.resources where code = 'OF-M-AGT' and is_active) = 0, 'el insumo nuevo queda inactivo';
end $$;
