-- Cinco empresas con copia: intacta, con otra cantidad, con otro precio, con composición editada y con un insumo de más.
-- Se arman desde el catálogo sin corregir (corre después de la reversión).
insert into public.organizations (id, name, slug)
select ('00000000-0000-4000-8000-0000000000b' || n)::uuid, 'Copia ' || n, 'copia-' || n from generate_series(1, 5) n;
insert into public.catalogs (name, type, organization_id, is_active)
select 'Catálogo Privado', 'private', id, true from public.organizations where slug like 'copia-%';
insert into public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, social_charges_pct, is_active)
select c.id, c.organization_id, r.code, r.name, r.unit, r.type, r.base_cost, r.social_charges_pct, true
  from public.catalogs c join public.organizations o on o.id = c.organization_id and o.slug like 'copia-%'
  cross join public.resources r where r.organization_id is null and r.is_active;
insert into public.master_tasks (organization_id, code, name, unit, category, daily_yield, fixed_cost, is_active)
select o.id, t.code, t.name, t.unit, t.category, t.daily_yield, t.fixed_cost, true
  from public.organizations o cross join public.master_tasks t
 where o.slug like 'copia-%' and t.organization_id is null and t.code in ('OF-ABE-004', 'OF-CUB-016', 'OF-ELE-107', 'OF-EXT-106');
insert into public.catalog_task_yields (master_task_id, resource_id, quantity)
select t.id, r.id, y.quantity
  from public.master_tasks t join public.organizations o on o.id = t.organization_id and o.slug like 'copia-%'
  join public.master_tasks g on g.organization_id is null and g.code = t.code
  join public.catalog_task_yields y on y.master_task_id = g.id join public.resources gr on gr.id = y.resource_id
  join public.resources r on r.organization_id = t.organization_id and r.code = gr.code;
update public.catalog_task_yields y set quantity = quantity * 2 from public.master_tasks t join public.organizations o on o.id = t.organization_id
 where y.master_task_id = t.id and o.slug = 'copia-2';
update public.resources r set base_cost = 99 from public.organizations o where o.id = r.organization_id and o.slug = 'copia-3' and r.code in ('OF-M-PPL', 'OF-M-CAN', 'OF-M-CPA');
insert into public.master_task_materials (master_task_id, material_name, unit, quantity)
select t.id, 'Editado por la empresa', 'u', 1 from public.master_tasks t join public.organizations o on o.id = t.organization_id where o.slug = 'copia-4';
insert into public.catalog_task_yields (master_task_id, resource_id, quantity)
select t.id, r.id, 1 from public.master_tasks t join public.organizations o on o.id = t.organization_id join public.resources r on r.organization_id = o.id and r.code = 'OF-GR-PIN'
 where o.slug = 'copia-5';
