-- Recursos del Catálogo ObraFlow que usan estos APU, con los valores de producción del 25/12/2026.
insert into public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, social_charges_pct, is_active)
select c.id, null, v.code, v.name, v.unit, v.type, v.cost, v.social::numeric, true
from public.catalogs c, (values
  ('OF-GR-PIN', 'Pintor', 'h', 'LABOR', 11000, 0),
  ('OF-GR-AYU', 'Ayudante de gremio', 'h', 'LABOR', 7500, 0),
  ('OF-M-ANT', 'Antióxido / convertidor', 'l', 'MATERIAL', 15000, null),
  ('OF-M-ENP', 'Enduido plástico interior', 'l', 'MATERIAL', 4731, null),
  ('OF-M-ESM', 'Esmalte sintético', 'l', 'MATERIAL', 19767, null),
  ('OF-M-FIX', 'Fijador sellador', 'l', 'MATERIAL', 4241, null),
  ('OF-M-IMG', 'Impregnante para madera', 'l', 'MATERIAL', 14000, null),
  ('OF-M-LIJ', 'Lija', 'u', 'MATERIAL', 900, null),
  ('OF-M-LXC', 'Látex para cielorrasos antihongo', 'l', 'MATERIAL', 7500, null),
  ('OF-M-LXE', 'Látex exterior', 'l', 'MATERIAL', 18893, null),
  ('OF-M-LXI', 'Látex interior', 'l', 'MATERIAL', 7125, null),
  ('OF-M-NYL', 'Nylon de protección', 'm²', 'MATERIAL', 500, null),
  ('OF-M-RAC', 'Revestimiento acrílico texturado', 'kg', 'MATERIAL', 5500, null),
  ('OF-M-REM', 'Removedor de pintura', 'l', 'MATERIAL', 12000, null)
) v(code, name, unit, type, cost, social)
where c.name = 'Catálogo ObraFlow'
  and not exists (select 1 from public.resources r where r.catalog_id = c.id and r.code = v.code);
