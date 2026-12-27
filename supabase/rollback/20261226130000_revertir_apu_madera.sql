-- Revierte 20261226130000_corregir_apu_madera: vuelve a los insumos, cantidades y textos anteriores y desactiva el insumo nuevo.
BEGIN;
DELETE FROM public.catalog_task_yields y USING public.master_tasks t
 WHERE y.master_task_id = t.id AND t.organization_id IS NULL AND t.code IN ('OF-EST-228', 'OF-EST-211');
INSERT INTO public.catalog_task_yields (master_task_id, resource_id, quantity)
SELECT t.id, r.id, m.qty
  FROM (VALUES
    ('OF-EST-228', 'OF-GR-CAR', 1), ('OF-EST-228', 'OF-GR-AYU', 1), ('OF-EST-228', 'OF-OG-M12', 4.7), ('OF-EST-228', 'OF-M-CLA', 0.2), ('OF-EST-228', 'OF-M-ANC', 0.35),
    ('OF-EST-211', 'OF-GR-CAR', 1), ('OF-EST-211', 'OF-GR-AYU', 1), ('OF-EST-211', 'OF-M-T26', 2.8), ('OF-EST-211', 'OF-M-OSB', 1.08), ('OF-EST-211', 'OF-M-ANC', 1.7), ('OF-EST-211', 'OF-M-CLA', 0.3)
  ) m(task_code, res_code, qty)
  JOIN public.catalogs c ON c.name = 'Catálogo ObraFlow' AND c.organization_id IS NULL
  JOIN public.master_tasks t ON t.organization_id IS NULL AND t.code = m.task_code
  JOIN public.resources r ON r.catalog_id = c.id AND r.code = m.res_code;
UPDATE public.master_tasks t SET description = d.description, specifications = d.specifications, updated_at = now()
  FROM (VALUES
    ('OF-EST-228', 'Bastidores de pino de 2x4 con montantes cada 40 cm, soleras y anclajes. La placa OSB, la aislación y el emplacado van aparte.',
     'Superficie de muro descontando aberturas. Madera y anclajes según cálculo estructural.'),
    ('OF-EST-211', 'Tirantes de pino de 2x6 cada 40 cm con placa OSB o fenólica clavada. No incluye piso ni cielorraso.',
     'Para luces de hasta unos 3 m, según cálculo estructural. Para tránsito la placa suele ser de 18 mm: revisá su precio.')
  ) d(code, description, specifications)
 WHERE t.organization_id IS NULL AND t.code = d.code;
UPDATE public.resources SET is_active = false WHERE organization_id IS NULL AND code = 'OF-WDF-M01';
COMMIT;
