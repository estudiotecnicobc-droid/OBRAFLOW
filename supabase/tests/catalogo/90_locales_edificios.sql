-- Costo por unidad con jornada de 9 h y cargas sociales, como lo calcula la app al usar la tarea.
create temp view costos_le as
select t.code, t.unit, sum(case when r.type = 'LABOR' then y.quantity * 9 / t.daily_yield * r.base_cost * (1 + coalesce(r.social_charges_pct, 0) / 100)
                                else y.quantity * r.base_cost end) costo,
       count(*) filter (where r.type = 'LABOR') oficios
from public.master_tasks t
join public.catalog_task_yields y on y.master_task_id = t.id
join public.resources r on r.id = y.resource_id
where t.source_metadata->>'version' = '2026-12-locales-edificios' group by t.id, t.code, t.unit;

do $$
declare c text;
begin
  assert (select count(*) from public.master_tasks where source_metadata->>'version' = '2026-12-locales-edificios' and organization_id is null) = 50, 'son 50 APU y no se duplican al repetir';
  assert (select string_agg(code, ', ' order by code) from public.master_tasks where source_metadata->>'version' = '2026-12-locales-edificios' and not is_active) = 'OF-DOC-201, OF-DOC-202, OF-DOC-203', 'solo quedan ocultas las tres de honorarios';
  assert (select string_agg(code, ', ' order by code) from public.resources where code like 'OF-LE-%' and not is_active) = 'OF-LE-S10, OF-LE-S11, OF-LE-S12', 'solo quedan ocultos los tres honorarios';
  assert (select count(*) from public.resources where code like 'OF-LE-%') = 50, 'son 50 insumos y no se duplican al repetir';
  assert (select count(*) from public.resources where code like 'OF-LE-%' and coalesce(pricing_notes, '') = '') = 0, 'cada precio dice de dónde sale';
  assert (select count(*) from costos_le where costo > 0 and (oficios > 0 or code like 'OF-DOC-%')) = 50, 'todas tienen costo, y mano de obra salvo las profesionales';
  assert (select count(*) from public.catalog_task_yields y join public.resources r on r.id = y.resource_id
          join public.master_tasks t on t.id = y.master_task_id
          where t.source_metadata->>'version' = '2026-12-locales-edificios' and coalesce(r.base_cost, 0) <= 0) = 0, 'ningún insumo queda en $ 0';
  assert (select count(*) from public.master_tasks t where t.organization_id is null and t.is_active
          group by lower(trim(t.name)) having count(*) > 1 limit 1) is null, 'no hay dos tareas activas con el mismo nombre';
  assert (select count(*) from public.master_tasks where source_metadata->>'version' = '2026-12-locales-edificios'
          and (unit not in ('m²', 'm³', 'ml', 'u') or coalesce(description, '') = '' or coalesce(specifications, '') = ''
               or source_metadata->>'rendimiento' not in ('derivado', 'estimado'))) = 0, 'unidad, alcance y origen del rendimiento cargados';

  select string_agg(code || ' ' || round(costo), ', ') into c from costos_le
   where (unit = 'm²' and costo not between 3000 and 800000) or (unit = 'ml' and costo not between 5000 and 900000) or (unit = 'u' and costo < 15000);
  assert c is null, 'costo fuera de rango: ' || c;

  -- El quincho completo cuesta más que su techo solo.
  assert (select costo from costos_le where code = 'OF-EXT-201') > (
    select sum(case when r.type = 'LABOR' then y.quantity * 9 / t.daily_yield * r.base_cost * (1 + coalesce(r.social_charges_pct, 0) / 100) else y.quantity * r.base_cost end)
      from public.master_tasks t join public.catalog_task_yields y on y.master_task_id = t.id join public.resources r on r.id = y.resource_id where t.code = 'OF-CUB-210'), 'el quincho incluye el techo y el piso';

  assert (select count(*) from public.master_tasks where source_metadata->>'version' in ('2026-12-obra-gruesa', '2026-12-refacciones', '2026-12-instalaciones') and is_active) = 194, 'no toca las tandas anteriores';
end $$;
