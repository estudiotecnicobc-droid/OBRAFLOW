-- Certificado a precio de venta: la línea base guarda el K del presupuesto en schedule_params.price_factor
-- y el certificado lo aplica al contrato y a los adicionales. Sin price_factor sigue a costo directo.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create function pg_temp.check(p_ok boolean, p_label text) returns void language plpgsql as $$
begin
  if p_ok is not true then raise exception 'FALLA: %', p_label; end if;
  raise notice 'ok: %', p_label;
end $$;
grant execute on all functions in schema pg_temp to authenticated;

-- Cocina: revestimiento 10 m² a $1.000 = 10.000 de costo directo. K = 1,5.
insert into public.projects (id, organization_id, name, start_date) values
  ('00000000-0000-0000-0000-0000000005d1', '00000000-0000-0000-0000-00000000000a', 'Cocina K', public.obra_hoy() - 20);
insert into public.budget_items (id, project_id, organization_id, task_id, quantity) values
  ('00000000-0000-0000-0000-0000000005e1', '00000000-0000-0000-0000-0000000005d1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000007a1', 10);

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';

select public.create_project_baseline('00000000-0000-0000-0000-0000000005d1', 'Contrato', 'v1',
  '{"workingDays":[1,2,3,4,5],"price_factor":1.5}', '[]',
  jsonb_build_array(jsonb_build_object('budget_item_id', '00000000-0000-0000-0000-0000000005e1',
    'task_id', '00000000-0000-0000-0000-0000000007a1', 'rubro', '14 REVESTIMIENTOS', 'description', 'Revestimiento',
    'unit', 'm2', 'quantity', 10, 'unit_cost', 1000, 'total_cost', 10000,
    'start_date', public.obra_hoy() - 10, 'end_date', public.obra_hoy() - 5, 'duration_days', 4))) as lb \gset

select public.record_progress('00000000-0000-0000-0000-0000000005e1', public.obra_hoy() - 1, 'percent', 50);

-- Adicional: conducto 4 ml a $1.000 de costo directo, con la obra aprobada.
reset role;
insert into public.budget_items (id, project_id, organization_id, task_id, quantity) values
  ('00000000-0000-0000-0000-0000000005e2', '00000000-0000-0000-0000-0000000005d1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000007a2', 4);
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select public.record_progress('00000000-0000-0000-0000-0000000005e2', public.obra_hoy(), 'percent', 100);

select public.issue_certificate('00000000-0000-0000-0000-0000000005d1', public.obra_hoy() - 20, public.obra_hoy(),
  '55555555-5555-5555-5555-555555555555', '{"00000000-0000-0000-0000-0000000005e2": 1000}') as c \gset

select pg_temp.check((select contract_total = 15000 and additional_total = 6000 and cumulative_amount = 7500 + 6000
                      from public.project_certificates where id = :'c'),
  'contrato y adicional a precio de venta (K 1,5): 15.000 + 6.000; certificado 7.500 + 6.000');
select pg_temp.check((select unit_price = 1500 and total_amount = 15000 from public.project_certificate_items
                      where certificate_id = :'c' and not is_additional), 'precio unitario del contrato × K');
select pg_temp.check((select unit_price = 1500 and total_amount = 6000 from public.project_certificate_items
                      where certificate_id = :'c' and is_additional), 'precio actual del adicional × K');

-- Sin price_factor (líneas base anteriores, como la de 30_contrato_cliente.sql): costo directo, como antes.
select pg_temp.check((select sum((l->>'total_amount')::numeric) = 1680000
                      from public.preview_certificate('00000000-0000-0000-0000-0000000002c2', public.obra_hoy()) l
                      where not (l->>'is_additional')::boolean),
  'línea base sin K: el contrato sigue a costo directo');

reset role;
