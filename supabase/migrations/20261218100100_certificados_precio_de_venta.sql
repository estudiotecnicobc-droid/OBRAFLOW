-- =============================================================================
-- Certificados a precio de venta (QA obra 2)
--
-- La línea base guarda en schedule_params.price_factor el coeficiente de pase K del
-- presupuesto en el momento de fijarla (precio de venta / costo directo). Los renglones
-- del certificado multiplican por ese K el precio unitario del contrato y el de los
-- adicionales, así el cliente recibe un certificado al mismo precio que el presupuesto
-- que aprobó.
--
-- Las líneas base anteriores no tienen price_factor: siguen certificando a costo directo
-- (K = 1), para no cambiar las obras que ya tienen certificados emitidos.
-- Mismo contrato de la función (firma y columnas); solo cambia el cálculo del precio.
-- =============================================================================

create or replace function public.certificate_lines(p_project_id uuid, p_period_end date, p_additional_prices jsonb)
returns table (
  baseline_item_id uuid, source_budget_item_id uuid, is_additional boolean, rubro text, description text, unit text,
  quantity numeric, unit_price numeric, total_amount numeric,
  previous_percent numeric, cumulative_percent numeric, previous_amount numeric, cumulative_amount numeric, sort_order integer)
language sql stable security definer set search_path to 'public' as $$
  with base as (
    select id,
           case when jsonb_typeof(schedule_params -> 'price_factor') = 'number'
                     and (schedule_params ->> 'price_factor')::numeric > 0
                then (schedule_params ->> 'price_factor')::numeric else 1 end as k
    from public.project_baselines where project_id = p_project_id order by number desc limit 1
  ), prev as (
    select ci.source_budget_item_id, ci.cumulative_percent, ci.cumulative_amount
    from public.project_certificate_items ci
    where ci.certificate_id = (select c.id from public.project_certificates c
                               where c.project_id = p_project_id and c.status <> 'voided'
                               order by c.number desc limit 1)
  ), prog as (
    select * from public.progress_at(p_project_id, p_period_end)
  ), contrato as (
    select bi.id as baseline_item_id, bi.source_budget_item_id, false as is_additional, bi.rubro, bi.description, bi.unit,
           bi.quantity,
           case when (select k from base) = 1 then bi.unit_cost else round(bi.unit_cost * (select k from base), 4) end as unit_price,
           case when (select k from base) = 1 then bi.total_cost else round(bi.total_cost * (select k from base), 2) end as total_amount,
           bi.sort_order
    from public.project_baseline_items bi where bi.baseline_id = (select id from base)
  ), adicionales as (
    select null::uuid, b.id, true, t.category, coalesce(t.name, 'Ítem adicional'), t.unit,
           b.quantity, round((p_additional_prices ->> b.id::text)::numeric * (select k from base), 4),
           round(b.quantity * round((p_additional_prices ->> b.id::text)::numeric * (select k from base), 4), 2),
           100000 + coalesce(b.sort_order, 0)
    from public.budget_items b
    left join public.tasks t on t.id = b.task_id
    where b.project_id = p_project_id
      and not exists (select 1 from contrato c where c.source_budget_item_id = b.id)
  ), renglones as (
    select * from contrato union all select * from adicionales
  )
  select r.baseline_item_id, r.source_budget_item_id, r.is_additional, r.rubro, r.description, r.unit,
         r.quantity, r.unit_price, r.total_amount,
         coalesce(pv.cumulative_percent, 0), coalesce(pg.cumulative_percent, 0),
         coalesce(pv.cumulative_amount, 0),
         round(coalesce(r.total_amount, 0) * coalesce(pg.cumulative_percent, 0) / 100, 2),
         (row_number() over (order by r.sort_order))::integer
  from renglones r
  left join prev pv on pv.source_budget_item_id = r.source_budget_item_id
  left join prog pg on pg.budget_item_id = r.source_budget_item_id
$$;

revoke all on function public.certificate_lines(uuid, date, jsonb) from public, anon, authenticated;
