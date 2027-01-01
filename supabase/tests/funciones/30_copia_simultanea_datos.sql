-- Copia simultánea de APU que comparten insumos (20270103100000): 12 APU con los mismos 3 insumos.
\set ON_ERROR_STOP 1
set client_min_messages = warning;
-- Restricciones de producción que el esquema de pruebas no trae.
create unique index if not exists resources_catalog_code_unique on public.resources (catalog_id, code);
create unique index if not exists catalogs_org_name_uidx on public.catalogs (name, organization_id) where organization_id is not null;

insert into public.resources (catalog_id, organization_id, code, name, unit, base_cost, type)
select '00000000-0000-0000-0000-0000000000d1', null, 'SIM-R' || r, 'Insumo ' || r, 'u', 10 * r, 'MATERIAL' from generate_series(1, 3) r;
insert into public.master_tasks (organization_id, code, name, unit, category)
select null, 'SIM-T' || lpad(t::text, 2, '0'), 'Tarea simultánea ' || t, 'u', 'Prueba' from generate_series(1, 12) t;
-- Las pares recorren los insumos en un orden y las impares en el otro.
insert into public.catalog_task_yields (master_task_id, resource_id, quantity)
select t.id, r.id, 1 from public.master_tasks t join public.resources r on r.code like 'SIM-R%' and r.organization_id is null
where t.code like 'SIM-T%' and t.organization_id is null
order by t.code, case when right(t.code, 1)::int % 2 = 0 then r.base_cost else -r.base_cost end;

-- Demora cada alta de insumo para que las copias se pisen siempre.
create function _f.demorar() returns trigger language plpgsql as $$ begin perform pg_sleep(0.05); return new; end $$;
create trigger trg_demorar after insert on public.resources for each row execute function _f.demorar();
