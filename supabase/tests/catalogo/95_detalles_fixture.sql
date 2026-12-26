-- Insumos que usan las tareas de los detalles constructivos (los que no cargaron los fixtures anteriores)
-- y fichas técnicas como estaban en producción el 26/12/2026.
insert into public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, is_active)
select c.id, null, v.code, v.name, v.unit, 'MATERIAL', v.cost, true
from public.catalogs c, (values
  ('OF-M-LV', 'Lana de vidrio 50 mm', 'm²', 6500),
  ('OF-M-M35', 'Montante 34 mm', 'ml', 1522),
  ('OF-M-S35', 'Solera 35 mm', 'ml', 1400),
  ('OF-M-T1', 'Tornillo T1 punta aguja', 'u', 24.73),
  ('OF-M-T2', 'Tornillo T2 punta aguja', 'u', 19.77),
  ('OF-M-FIJ', 'Fijación tarugo + tornillo N°8', 'u', 178),
  ('OF-M-PY', 'Placa de yeso 12,5 mm estándar', 'm²', 12844),
  ('OF-M-CEM', 'Cemento Portland', 'kg', 329),
  ('OF-M-ARG', 'Arena gruesa', 'm³', 49949),
  ('OF-M-HID', 'Hidrófugo inorgánico', 'kg', 2200),
  ('OF-M-POL', 'Film de polietileno 200 µm', 'm²', 900),
  ('OF-M-CIP', 'Cinta de embalar', 'u', 3500)
) v(code, name, unit, cost)
where c.name = 'Catálogo ObraFlow'
  and not exists (select 1 from public.resources r where r.catalog_id = c.id and r.code = v.code);

insert into public.master_tasks (organization_id, code, name, unit, technical_sheet)
select null, v.code, 'Tarea con ficha ' || v.code, 'u',
       case when v.ficha is null then null
            else jsonb_build_object('version', 1, 'ficha', v.ficha, 'titulo', 'Ficha ' || v.ficha, 'esquemaSvg', '<svg viejo/>', 'relacionadas', '[]'::jsonb) end
from (values
  ('OF-FUN-104', 'HA-ZAP'),
  ('OF-CUB-017', 'HA-LOS'),
  ('OF-MAM-111', 'HA-ENC'),
  ('OF-MAM-112', 'HA-ENC'),
  ('OF-EST-002', 'HA-ENC'),
  ('OF-EST-001', 'HA-COL'),
  ('OF-AIS-001', 'MAM-CAP'),
  ('OF-MAM-101', 'MAM-COM15'),
  ('OF-MAM-105', 'MAM-HUE12'),
  ('OF-CUB-008', 'CUB-CHA'),
  ('OF-CUB-009', 'CUB-CHA'),
  ('OF-CUB-010', 'CUB-CHA'),
  ('OF-CUB-001', 'CUB-MEM'),
  ('OF-CUB-002', 'CUB-MEM'),
  ('OF-CUB-104', 'CUB-TEJ'),
  ('OF-CUB-011', 'CUB-TEJ'),
  ('OF-CUB-012', 'CUB-TEJ'),
  ('OF-CAR-001', 'PIS-CAR'),
  ('OF-MAM-107', null),
  ('OF-MAM-102', null),
  ('OF-FUN-005', null),
  ('OF-FUN-004', null),
  ('OF-EST-208', null)
) v(code, ficha)
where not exists (select 1 from public.master_tasks t where t.organization_id is null and t.code = v.code);
update public.master_tasks set technical_sheet = null where organization_id is null and code in ('OF-AIS-201', 'OF-EST-208');
