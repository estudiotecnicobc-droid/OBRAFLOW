-- Recursos del Catálogo ObraFlow que usan los APU de steel frame, con los valores de producción.
do $$ begin
  assert (select count(*) from public.master_tasks where code like 'OF-STF-%') = 0, 'sin Catálogo ObraFlow la migración no carga nada';
end $$;
insert into public.catalogs (name, type, organization_id, is_active) values ('Catálogo ObraFlow', 'global', null, true);
insert into public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, social_charges_pct, is_active)
select c.id, null, v.code, v.name, v.unit, v.type, v.cost, v.social, true
from public.catalogs c, (values
  ('OF-MO-OE', 'Oficial Especializado', 'h', 'LABOR', 7697, 95), ('OF-MO-AY', 'Ayudante', 'h', 'LABOR', 5601, 95),
  ('OF-GR-DUR', 'Colocador de placa de yeso (durlero)', 'h', 'LABOR', 12000, 0), ('OF-GR-AYU', 'Ayudante de gremio', 'h', 'LABOR', 7500, 0),
  ('OF-DUR-M02', 'Aislante EPS para EIFS', 'm²', 'MATERIAL', 7000, null), ('OF-DUR-M08', 'Base Coat bicomponente 25 kg', 'u', 'MATERIAL', 96225, null),
  ('OF-DUR-M13', 'Fleje metálico 50 mm', 'ml', 'MATERIAL', 1300, null), ('OF-DUR-M15', 'Malla FV 5x5 160 g 50 m x 1 m', 'rollo', 'MATERIAL', 125000, null),
  ('OF-DUR-M35', 'Placa Estándar 12,5 mm 1,20x2,40', 'u', 'MATERIAL', 21769, null), ('OF-DUR-M40', 'Placa RH 12,5 mm 1,20x2,40', 'u', 'MATERIAL', 29924.65, null),
  ('OF-DUR-M51', 'Tarugo N°8 c/tope + tornillo', 'u', 'MATERIAL', 178, null), ('OF-DUR-M53', 'Tornillo alas 8x1¼"', 'u', 'MATERIAL', 60, null),
  ('OF-DUR-M57', 'Tornillo T2 6x1" 25 mm', 'u', 'MATERIAL', 27.14, null)
) v(code, name, unit, type, cost, social)
where c.name = 'Catálogo ObraFlow';
