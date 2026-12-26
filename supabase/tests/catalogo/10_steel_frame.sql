create temp view costos as
select t.code, sum(case when r.type = 'LABOR' then y.quantity * 8 / t.daily_yield * r.base_cost * (1 + coalesce(r.social_charges_pct, 0) / 100)
                        else y.quantity * r.base_cost end) costo
from public.master_tasks t
join public.catalog_task_yields y on y.master_task_id = t.id
join public.resources r on r.id = y.resource_id
where t.code like 'OF-STF-%' group by t.code;

do $$ begin
  assert (select count(*) from public.master_tasks where code like 'OF-STF-%' and organization_id is null and is_active) = 7, 'son 7 APU y no se duplican al repetir';
  assert (select count(*) from public.resources where code like 'OF-STF-M%') = 10, 'son 10 insumos y no se duplican al repetir';
  assert (select count(*) from public.resources where code like 'OF-STF-M%' and coalesce(pricing_notes, '') = '') = 0, 'cada precio dice de dónde sale';
  assert (select count(*) from costos) = 7, 'los 7 APU tienen insumos';
  assert (select count(*) from costos where costo < 10000 or costo > 120000) = 0, 'ningún costo por m² fuera de rango';
end $$;
select code, round(costo) from costos order by 1;
