-- Recursos del Catálogo ObraFlow que usan los APU de locales, edificios y exteriores, con los valores de producción
-- del 21/12/2026 (los que no cargaron ya los fixtures anteriores).
insert into public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, social_charges_pct, is_active)
select c.id, null, v.code, v.name, v.unit, v.type, v.cost, v.social::numeric, true
from public.catalogs c, (values
  ('OF-E-REG', 'Alquiler de regla vibradora (por día)', 'u', 'SUBCONTRACT', 30000, null),
  ('OF-GR-VID', 'Vidriero', 'h', 'LABOR', 11000, 0),
  ('OF-M-CJO', 'Caja octogonal', 'u', 'MATERIAL', 1200, null),
  ('OF-M-HPP', 'Hoja de puerta placa 0,80', 'u', 'MATERIAL', 120000, null),
  ('OF-M-ICB', 'Impermeabilizante cementicio bicomponente', 'kg', 'MATERIAL', 3200, null),
  ('OF-M-REM', 'Removedor de pintura', 'l', 'MATERIAL', 12000, null),
  ('OF-M-SJU', 'Sellador asfáltico para juntas', 'kg', 'MATERIAL', 6000, null),
  ('OF-M-VEC', 'Venecita', 'm²', 'MATERIAL', 45000, null),
  ('OF-S-SIL', 'Equipo de trabajo en altura (anclajes, líneas de vida, silleta)', 'gl', 'SUBCONTRACT', 450000, null),
  ('OF-S-VOL', 'Volquete 5 m³ (alquiler y disposición)', 'u', 'SUBCONTRACT', 140000, null)
) v(code, name, unit, type, cost, social)
where c.name = 'Catálogo ObraFlow';
