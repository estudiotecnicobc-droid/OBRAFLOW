do $$
declare usa text;
begin
  select string_agg(code || ' ' || res || '=' || trim_scale(q), ', ' order by code, res) into usa from _comp
   where org = 'general' and res in ('OF-M-C15','OF-M-C25','OF-M-C40','OF-M-P50','OF-M-P63','OF-M-AGA','OF-M-AGT');
  assert usa = 'OF-ELE-003 OF-M-C25=54, OF-ELE-005 OF-M-C25=18, OF-ELE-006 OF-M-C15=21, OF-ELE-007 OF-M-C25=18, OF-ELE-008 OF-M-C25=18, OF-ELE-009 OF-M-C40=36, OF-ELE-010 OF-M-C40=36, OF-GAS-105 OF-M-AGT=0.4, OF-SAN-004 OF-M-P63=1.05, OF-SAN-202 OF-M-P63=3.15', usa;
  assert (select count(*) from _comp a join _comp b using (org, code) where a.org = 'general' and a.res in ('OF-M-C15','OF-M-C25','OF-M-C40') and b.res = 'OF-M-COR' and a.q <> 3 * b.q) = 0, 'tres conductores por metro de caño';
  assert (select count(*) from public.resources where organization_id is null and code = 'OF-M-AGT' and is_active and coalesce(pricing_notes, '') <> '') = 1, 'un solo insumo nuevo';
  assert (select count(*) from _comp) = (select count(*) from _antes), 'no agrega ni quita renglones';
  assert (select specifications from public.master_tasks where organization_id is null and code = 'OF-SAN-004') like 'PVC 63%', 'texto del desagüe';
  assert (select description from public.master_tasks where organization_id is null and code = 'OF-ELE-004') like '%dos circuitos.', 'texto del tablero';
end $$;
