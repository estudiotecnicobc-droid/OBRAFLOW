do $$
declare usa text;
begin
  select string_agg(org || ' ' || code || ' ' || res || '=' || trim_scale(q), ', ' order by org, code, res) into usa from (
    select org, code, res, q from _comp where org <> 'general' except select * from _antes) x;
  assert usa = 'copia-1 OF-ELE-005 OF-M-C25=18, copia-1 OF-GAS-105 OF-M-AGT=0.4, copia-1 OF-SAN-004 OF-M-P63=1.05, copia-3 OF-ELE-005 OF-M-C25=18', coalesce(usa, 'ninguna');
  assert (select bool_and(mismo) from _comp), 'cada copia usa insumos de su empresa';
  assert (select base_cost from _comp where org = 'copia-3' and code = 'OF-ELE-005' and res = 'OF-M-C25') = 99, 'el precio de la empresa no cambia';
  assert (select count(*) from public.resources where organization_id is not null and code in ('OF-M-AGT', 'OF-M-P63')) = 2, 'no duplica insumos';
  assert (select count(*) from public.master_tasks where organization_id is not null and specifications like 'PVC 63%') = 1, 'texto solo en la copia corregida';
end $$;
