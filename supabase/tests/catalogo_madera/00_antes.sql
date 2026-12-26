create view costos as
select t.code, round(sum(case when r.type = 'LABOR' then y.quantity * 9 / t.daily_yield * r.base_cost * (1 + coalesce(r.social_charges_pct, 0) / 100)
                              else y.quantity * r.base_cost end)) costo, count(*) renglones
  from public.master_tasks t join public.catalog_task_yields y on y.master_task_id = t.id join public.resources r on r.id = y.resource_id
 where t.organization_id is null group by t.id, t.code;
create table antes as
select t.code, t.description, t.specifications, t.daily_yield, c.costo,
       (select string_agg(r.code || ' x ' || trim_scale(y.quantity), ', ' order by r.code) from public.catalog_task_yields y join public.resources r on r.id = y.resource_id where y.master_task_id = t.id) usa
  from public.master_tasks t join costos c on c.code = t.code where t.organization_id is null;
do $$ begin
  assert (select costo from antes where code = 'OF-EST-228') = 31352 and (select costo from antes where code = 'OF-EST-211') = 61400, 'parte de los costos de producción';
end $$;
