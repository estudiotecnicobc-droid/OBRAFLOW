-- Las tres tareas a corregir y las tres dueñas legítimas de esos insumos, como están en producción
-- (21/12/2026), más una empresa que ya copió la puerta placa.
do $$ begin
  assert (select count(*) from public.resources where code in ('OF-M-PPM', 'OF-M-CNL', 'OF-M-CPE')) = 0, 'sin Catálogo ObraFlow la migración no carga nada';
end $$;
insert into public.catalogs (name, type, organization_id, is_active) values ('Catálogo ObraFlow', 'global', null, true);
insert into public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, social_charges_pct, is_active)
select c.id, null, v.code, v.name, v.unit, v.type, v.cost, v.social::numeric, true
from public.catalogs c, (values
  ('OF-GR-ELE', 'Electricista matriculado', 'h', 'LABOR', 15000, 0),
  ('OF-GR-PIN', 'Pintor', 'h', 'LABOR', 11000, 0),
  ('OF-GR-SAN', 'Plomero sanitarista', 'h', 'LABOR', 14000, 0),
  ('OF-M-ARG', 'Arena gruesa', 'm³', 'MATERIAL', 49949, null),
  ('OF-M-BAJ', 'Caño de bajada pluvial PVC 100', 'ml', 'MATERIAL', 6500, null),
  ('OF-M-CAB', 'Cemento de albañilería', 'kg', 'MATERIAL', 304, null),
  ('OF-M-CAN', 'Canilla de servicio', 'u', 'MATERIAL', 25000, null),
  ('OF-M-CPA', 'Césped en panes', 'm²', 'MATERIAL', 6000, null),
  ('OF-M-HER', 'Herrajes de puerta (picaporte y cerradura)', 'u', 'MATERIAL', 35000, null),
  ('OF-M-PPL', 'Pintura para piletas (clorocaucho)', 'l', 'MATERIAL', 25000, null),
  ('OF-M-SEL', 'Sellador poliuretánico (cartucho)', 'u', 'MATERIAL', 14000, null),
  ('OF-M-TAU', 'Tornillo autoperforante con arandela', 'u', 'MATERIAL', 180, null),
  ('OF-MO-AY', 'Ayudante', 'h', 'LABOR', 5601, 95),
  ('OF-MO-OF', 'Oficial', 'h', 'LABOR', 6585, 95)
) v(code, name, unit, type, cost, social)
where c.name = 'Catálogo ObraFlow';
insert into public.master_tasks (organization_id, code, name, unit, category, daily_yield, fixed_cost, is_active) values
  (null, 'OF-ABE-004', 'Puerta placa con marco', 'u', '18 CARPINTERÍA DE MADERA', 2, 0, true),
  (null, 'OF-CUB-016', 'Canaleta y bajada pluvial', 'ml', '16 CUBIERTAS', 15, 0, true),
  (null, 'OF-ELE-107', 'Cajas de pase', 'u', '26 INSTALACIÓN ELÉCTRICA', 45, 0, true),
  (null, 'OF-PIN-127', 'Pintura de pileta', 'm²', '34 PINTURA', 22.5, 0, true),
  (null, 'OF-SAN-126', 'Canilla de servicio', 'u', '23 INSTALACIÓN SANITARIA', 9, 0, true),
  (null, 'OF-EXT-106', 'Césped en panes', 'm²', '35 OBRAS EXTERIORES', 60, 0, true);
insert into public.catalog_task_yields (master_task_id, resource_id, quantity)
select t.id, r.id, v.qty from (values
  ('OF-ABE-004', 'OF-MO-OF', 1), ('OF-ABE-004', 'OF-M-ARG', 0.03), ('OF-ABE-004', 'OF-MO-AY', 1), ('OF-ABE-004', 'OF-M-PPL', 1), ('OF-ABE-004', 'OF-M-CAB', 10), ('OF-ABE-004', 'OF-M-HER', 1),
  ('OF-CUB-016', 'OF-M-BAJ', 0.4), ('OF-CUB-016', 'OF-MO-OF', 1), ('OF-CUB-016', 'OF-M-SEL', 0.05), ('OF-CUB-016', 'OF-MO-AY', 1), ('OF-CUB-016', 'OF-M-CAN', 1.05), ('OF-CUB-016', 'OF-M-TAU', 3),
  ('OF-ELE-107', 'OF-M-CPA', 1), ('OF-ELE-107', 'OF-GR-ELE', 1),
  ('OF-PIN-127', 'OF-GR-PIN', 1), ('OF-PIN-127', 'OF-M-PPL', 0.35),
  ('OF-SAN-126', 'OF-GR-SAN', 1), ('OF-SAN-126', 'OF-M-CAN', 1),
  ('OF-EXT-106', 'OF-MO-AY', 1), ('OF-EXT-106', 'OF-M-CPA', 1.05)
) v(task, res, qty)
join public.master_tasks t on t.code = v.task join public.resources r on r.code = v.res;
insert into public.organizations (id, name, slug) values ('00000000-0000-4000-8000-0000000000aa', 'Empresa con copia', 'empresa-con-copia');
insert into public.master_tasks (organization_id, code, name, unit, category, daily_yield, fixed_cost, is_active)
select '00000000-0000-4000-8000-0000000000aa', code, name, unit, category, daily_yield, 0, true from public.master_tasks where code = 'OF-ABE-004';
insert into public.catalog_task_yields (master_task_id, resource_id, quantity)
select t.id, r.id, 1 from public.master_tasks t, public.resources r where t.organization_id is not null and r.code = 'OF-M-PPL';
create table _antes as select count(*) n from public.catalog_task_yields y join public.master_tasks t on t.id = y.master_task_id where t.organization_id is null;
