-- Composición de producción al 28/12/2026 de las diez tareas a corregir (más el tablero, que solo cambia de texto).
do $$ begin
  assert (select count(*) from public.resources where code = 'OF-M-AGT') = 0, 'sin Catálogo ObraFlow la migración no carga nada';
end $$;
insert into public.catalogs (name, type, organization_id, is_active) values ('Catálogo ObraFlow', 'global', null, true);
insert into public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, is_active)
select c.id, null, v.code, v.code, 'u', v.type, v.cost, true from public.catalogs c, (values
  ('OF-MO-AY','LABOR',5601),('OF-MO-OE','LABOR',7000),('OF-GR-AYU','LABOR',9000),('OF-GR-GAS','LABOR',15000),('OF-GR-SAN','LABOR',14000),
  ('OF-M-C15','MATERIAL',600),('OF-M-C25','MATERIAL',900),('OF-M-C40','MATERIAL',1400),('OF-M-COR','MATERIAL',650),('OF-M-CJR','MATERIAL',1200),
  ('OF-M-CJO','MATERIAL',1200),('OF-M-MOD','MATERIAL',7500),('OF-M-TER','MATERIAL',18000),('OF-M-T20','MATERIAL',13500),('OF-M-APV','MATERIAL',2500),
  ('OF-M-P40','MATERIAL',3000),('OF-M-P50','MATERIAL',3500),('OF-M-P63','MATERIAL',4500),('OF-M-AGA','MATERIAL',5000),('OF-M-GTF','MATERIAL',6500)
) v(code, type, cost) where c.name = 'Catálogo ObraFlow';
insert into public.master_tasks (organization_id, code, name, unit, category, daily_yield, fixed_cost, is_active, description, specifications)
select null, v.code, v.code, 'u', 'INSTALACIONES', 5, 0, true, v.d, v.s from (values
  ('OF-ELE-003',null,null),('OF-ELE-005',null,null),('OF-ELE-006',null,null),('OF-ELE-007',null,null),('OF-ELE-008',null,null),('OF-ELE-009',null,null),('OF-ELE-010',null,null),
  ('OF-SAN-202',null,null),('OF-GAS-105',null,null),
  ('OF-SAN-004','Caño de desagüe desde la pileta hasta la cámara o pileta de patio.','PVC 40/50 hasta la pileta de patio o cámara'),
  ('OF-ELE-004','Tablero nuevo con térmicas y disyuntor para el sector.','Plantas altas o sectores')
) v(code, d, s);
insert into public.catalog_task_yields (master_task_id, resource_id, quantity)
select t.id, r.id, v.q from (values
  ('OF-ELE-003','OF-MO-OE',1),('OF-ELE-003','OF-M-C25',50),('OF-ELE-003','OF-M-COR',18),('OF-ELE-003','OF-M-TER',1),
  ('OF-ELE-005','OF-MO-OE',1),('OF-ELE-005','OF-M-C25',14),('OF-ELE-005','OF-M-COR',6),('OF-ELE-005','OF-M-CJR',1),('OF-ELE-005','OF-M-MOD',1),
  ('OF-ELE-006','OF-MO-OE',1),('OF-ELE-006','OF-M-C15',16),('OF-ELE-006','OF-M-COR',7),('OF-ELE-006','OF-M-CJO',1),('OF-ELE-006','OF-M-CJR',1),('OF-ELE-006','OF-M-MOD',1),
  ('OF-ELE-007','OF-MO-OE',1),('OF-ELE-007','OF-M-C25',14),('OF-ELE-007','OF-M-COR',6),
  ('OF-ELE-008','OF-MO-OE',1),('OF-ELE-008','OF-M-C25',14),('OF-ELE-008','OF-M-COR',6),
  ('OF-ELE-009','OF-MO-OE',1),('OF-ELE-009','OF-M-C40',30),('OF-ELE-009','OF-M-COR',12),
  ('OF-ELE-010','OF-MO-OE',1),('OF-ELE-010','OF-M-C40',30),('OF-ELE-010','OF-M-COR',12),('OF-ELE-010','OF-M-T20',1),
  ('OF-SAN-004','OF-MO-OE',1),('OF-SAN-004','OF-M-APV',0.5),('OF-SAN-004','OF-M-P50',1.05),
  ('OF-SAN-202','OF-GR-SAN',0.4486),('OF-SAN-202','OF-M-P40',1.5),('OF-SAN-202','OF-M-P50',3.15),
  ('OF-GAS-105','OF-GR-GAS',1),('OF-GAS-105','OF-M-AGA',0.4),('OF-GAS-105','OF-M-GTF',1.05)
) v(t, r, q) join public.master_tasks t on t.code = v.t join public.resources r on r.code = v.r;

-- Empresas: 1 intacta, 2 con otra cantidad de cable, 3 con precios propios, 4 con composición editada, 5 con un insumo de más.
insert into public.organizations (id, name, slug)
select ('00000000-0000-4000-8000-0000000000b' || n)::uuid, 'Copia ' || n, 'copia-' || n from generate_series(1, 5) n;
insert into public.catalogs (name, type, organization_id, is_active) select 'Catálogo Privado', 'private', id, true from public.organizations where slug like 'copia-%';
insert into public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, is_active)
select c.id, c.organization_id, r.code, r.name, r.unit, r.type, r.base_cost, true from public.catalogs c
  join public.organizations o on o.id = c.organization_id and o.slug like 'copia-%' cross join public.resources r
 where r.organization_id is null and r.code <> 'OF-M-P63';
insert into public.master_tasks (organization_id, code, name, unit, category, daily_yield, fixed_cost, is_active, description, specifications)
select o.id, t.code, t.name, t.unit, t.category, t.daily_yield, t.fixed_cost, true, t.description, t.specifications
  from public.organizations o cross join public.master_tasks t
 where o.slug like 'copia-%' and t.organization_id is null and t.code in ('OF-ELE-005', 'OF-SAN-004', 'OF-GAS-105');
insert into public.catalog_task_yields (master_task_id, resource_id, quantity)
select t.id, r.id, y.quantity from public.master_tasks t
  join public.master_tasks g on g.organization_id is null and g.code = t.code
  join public.catalog_task_yields y on y.master_task_id = g.id join public.resources gr on gr.id = y.resource_id
  join public.resources r on r.organization_id = t.organization_id and r.code = gr.code where t.organization_id is not null;
update public.catalog_task_yields y set quantity = quantity * 2 from public.master_tasks t join public.organizations o on o.id = t.organization_id
 where y.master_task_id = t.id and o.slug = 'copia-2';
update public.resources r set base_cost = 99 from public.organizations o where o.id = r.organization_id and o.slug = 'copia-3' and r.code in ('OF-M-C25', 'OF-M-P50', 'OF-M-AGA');
insert into public.master_task_materials (master_task_id, material_name, unit, quantity)
select t.id, 'Editado', 'u', 1 from public.master_tasks t join public.organizations o on o.id = t.organization_id where o.slug = 'copia-4';
insert into public.catalog_task_yields (master_task_id, resource_id, quantity)
select t.id, r.id, 1 from public.master_tasks t join public.organizations o on o.id = t.organization_id
  join public.resources r on r.organization_id = o.id and r.code = 'OF-M-T20' where o.slug = 'copia-5';

create view _comp as
select coalesce(o.slug, 'general') org, t.code, r.code res, y.quantity q, r.organization_id is not distinct from t.organization_id mismo, r.base_cost
  from public.catalog_task_yields y join public.master_tasks t on t.id = y.master_task_id join public.resources r on r.id = y.resource_id
  left join public.organizations o on o.id = t.organization_id;
create table _antes as select org, code, res, q from _comp;
create table _textos as select id, description, specifications from public.master_tasks;
