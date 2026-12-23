-- Costo por unidad con jornada de 9 h y cargas sociales, como lo calcula la app al usar la tarea.
create temp view costos_og as
select t.code, t.unit, sum(case when r.type = 'LABOR' then y.quantity * 9 / t.daily_yield * r.base_cost * (1 + coalesce(r.social_charges_pct, 0) / 100)
                                else y.quantity * r.base_cost end) costo,
       count(*) filter (where r.type = 'LABOR') oficios
from public.master_tasks t
join public.catalog_task_yields y on y.master_task_id = t.id
join public.resources r on r.id = y.resource_id
where t.source_metadata->>'version' = '2026-12-obra-gruesa' group by t.id, t.code, t.unit;

do $$
declare
  integral numeric; desglosado numeric;
  c text;
begin
  assert (select count(*) from public.master_tasks where source_metadata->>'version' = '2026-12-obra-gruesa' and organization_id is null and is_active) = 70, 'son 70 APU y no se duplican al repetir';
  assert (select count(*) from public.resources where code like 'OF-OG-%') = 23, 'son 23 insumos y no se duplican al repetir';
  assert (select count(*) from public.resources where code like 'OF-OG-%' and coalesce(pricing_notes, '') = '') = 0, 'cada precio dice de dónde sale';
  assert (select count(*) from costos_og where costo > 0 and oficios > 0) = 70, 'todas las tareas tienen costo y mano de obra';
  assert (select count(*) from public.master_tasks t where t.organization_id is null and t.is_active
          group by lower(trim(t.name)) having count(*) > 1 limit 1) is null, 'no hay dos tareas activas con el mismo nombre';
  assert (select count(*) from public.master_tasks where source_metadata->>'version' = '2026-12-obra-gruesa'
          and (unit not in ('m²', 'm³', 'ml', 'u', 'kg') or coalesce(description, '') = '' or coalesce(specifications, '') = ''
               or source_metadata->>'rendimiento' not in ('derivado', 'estimado'))) = 0, 'unidad, alcance y origen del rendimiento cargados';

  -- Hormigón armado por m³: ningún elemento fuera del rango de los APU que ya estaban.
  select string_agg(code || ' ' || round(costo), ', ') into c from costos_og
   where code in ('OF-FUN-201','OF-FUN-207','OF-FUN-208','OF-FUN-209','OF-FUN-211','OF-EST-201','OF-EST-202','OF-EST-203','OF-EST-204','OF-EST-205','OF-EST-212','OF-EST-213','OF-EST-214')
     and costo not between 600000 and 1250000;
  assert c is null, 'hormigón armado fuera de rango: ' || c;

  -- El tabique de 20 completo cuesta parecido a sumar encofrado, acero y colado por separado.
  select costo into integral from costos_og where code = 'OF-EST-202';
  select 10 * (select costo from costos_og where code = 'OF-EST-217') + 80 * (select costo from costos_og where code = 'OF-EST-215')
       + (select costo from costos_og where code = 'OF-EST-219') into desglosado;
  assert abs(integral / desglosado - 1) < 0.05, format('tabique completo %s y desglosado %s no cierran', round(integral), round(desglosado));

  assert (select count(*) from public.master_tasks where code in ('HA_COLUMNA', 'AAC') and is_active) = 0, 'las tareas viejas salen del catálogo';
  assert (select count(*) from public.master_tasks where code in ('HA_COLUMNA', 'AAC')) = 3, 'las tareas viejas no se borran';
  assert (select count(*) from public.master_tasks where source_metadata->>'retirada' = '20261222100000') = 2, 'solo se marca lo que estaba activo';
end $$;
