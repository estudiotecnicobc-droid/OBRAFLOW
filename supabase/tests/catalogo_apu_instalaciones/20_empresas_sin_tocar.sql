do $$ begin
  assert not exists ((select org, code, res, q from _comp where org <> 'general') except (select * from _antes)), 'la corrección general no toca copias de empresas';
end $$;
