-- Costo por unidad con jornada de 9 h y cargas sociales, como lo calcula la app al usar la tarea.
create temp view costos_rt as
select t.code, t.unit, sum(case when r.type = 'LABOR' then y.quantity * 9 / t.daily_yield * r.base_cost * (1 + coalesce(r.social_charges_pct, 0) / 100)
                                else y.quantity * r.base_cost end) costo,
       count(*) filter (where r.type = 'LABOR') oficios
from public.master_tasks t
join public.catalog_task_yields y on y.master_task_id = t.id
join public.resources r on r.id = y.resource_id
where t.source_metadata->>'version' = '2026-12-refacciones' group by t.id, t.code, t.unit;

do $$
declare c text;
begin
  assert (select count(*) from public.master_tasks where source_metadata->>'version' = '2026-12-refacciones' and organization_id is null and is_active) = 63, 'son 63 APU y no se duplican al repetir';
  assert (select count(*) from public.resources where code like 'OF-RT-%') = 25, 'son 25 insumos y no se duplican al repetir';
  assert (select count(*) from public.resources where code like 'OF-RT-%' and coalesce(pricing_notes, '') = '') = 0, 'cada precio dice de dónde sale';
  assert (select count(*) from costos_rt where costo > 0 and oficios > 0) = 63, 'todas las tareas tienen costo y mano de obra';
  assert (select count(*) from public.catalog_task_yields y join public.resources r on r.id = y.resource_id
          join public.master_tasks t on t.id = y.master_task_id
          where t.source_metadata->>'version' = '2026-12-refacciones' and coalesce(r.base_cost, 0) <= 0) = 0, 'ningún insumo queda en $ 0';
  assert (select count(*) from public.master_tasks t where t.organization_id is null and t.is_active
          group by lower(trim(t.name)) having count(*) > 1 limit 1) is null, 'no hay dos tareas activas con el mismo nombre';
  assert (select count(*) from public.master_tasks where source_metadata->>'version' = '2026-12-refacciones'
          and (unit not in ('m²', 'm³', 'ml', 'u') or coalesce(description, '') = '' or coalesce(specifications, '') = ''
               or source_metadata->>'rendimiento' not in ('derivado', 'estimado'))) = 0, 'unidad, alcance y origen del rendimiento cargados';

  select string_agg(code || ' ' || round(costo), ', ') into c from costos_rt
   where (unit = 'm²' and costo not between 3000 and 250000) or (unit = 'ml' and costo not between 3000 and 100000);
  assert c is null, 'costo fuera de rango: ' || c;

  -- Las tareas completas cuestan más que cada una de sus capas cargadas por separado.
  assert (select costo from costos_rt where code = 'OF-REV-202') > (select costo from costos_rt where code = 'OF-REV-201'), 'el revoque completo incluye el azotado';
  assert (select costo from costos_rt where code = 'OF-REV-202') > (select costo from costos_rt where code = 'OF-REV-203'), 'el exterior lleva una capa más que el interior';

  assert (select count(*) from public.master_tasks where source_metadata->>'version' = '2026-12-obra-gruesa' and is_active) = 70, 'no toca la tanda de obra gruesa';
end $$;
