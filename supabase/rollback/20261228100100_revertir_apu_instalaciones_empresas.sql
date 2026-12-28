-- Revierte 20261228100100: las copias de empresas vuelven a cantidades e insumos anteriores.
-- También alcanza a las copias hechas después de la corrección. Correrla antes que 20261228100000_revertir_apu_instalaciones.
BEGIN;
CREATE TEMP TABLE _of_aj (task_code text, old_code text, old_qty numeric, new_code text, new_qty numeric) ON COMMIT DROP;
INSERT INTO _of_aj VALUES
  ('OF-ELE-003', 'OF-M-C25', 50, 'OF-M-C25', 54),
  ('OF-ELE-005', 'OF-M-C25', 14, 'OF-M-C25', 18),
  ('OF-ELE-006', 'OF-M-C15', 16, 'OF-M-C15', 21),
  ('OF-ELE-007', 'OF-M-C25', 14, 'OF-M-C25', 18),
  ('OF-ELE-008', 'OF-M-C25', 14, 'OF-M-C25', 18),
  ('OF-ELE-009', 'OF-M-C40', 30, 'OF-M-C40', 36),
  ('OF-ELE-010', 'OF-M-C40', 30, 'OF-M-C40', 36),
  ('OF-SAN-004', 'OF-M-P50', 1.05, 'OF-M-P63', 1.05),
  ('OF-SAN-202', 'OF-M-P50', 3.15, 'OF-M-P63', 3.15),
  ('OF-GAS-105', 'OF-M-AGA', 0.4, 'OF-M-AGT', 0.4);
UPDATE public.catalog_task_yields y SET resource_id = old.id, quantity = a.old_qty
  FROM _of_aj a
  JOIN public.master_tasks t ON t.organization_id IS NOT NULL AND t.code = a.task_code
  JOIN public.resources new ON new.organization_id = t.organization_id AND new.code = a.new_code
  JOIN public.resources old ON old.organization_id = t.organization_id AND old.code = a.old_code
 WHERE y.master_task_id = t.id AND y.resource_id = new.id AND y.quantity = a.new_qty;
UPDATE public.resources r SET is_active = false
 WHERE r.organization_id IS NOT NULL AND r.code = 'OF-M-AGT'
   AND NOT EXISTS (SELECT 1 FROM public.catalog_task_yields y WHERE y.resource_id = r.id);
UPDATE public.master_tasks t SET description = 'Caño de desagüe desde la pileta hasta la cámara o pileta de patio.', specifications = 'PVC 40/50 hasta la pileta de patio o cámara'
 WHERE t.organization_id IS NOT NULL AND t.code = 'OF-SAN-004' AND t.description = 'Caño de desagüe de 63 mm desde la pileta hasta la boca de acceso o la cámara.' AND t.specifications = 'PVC 63 hasta la boca de acceso o cámara';
COMMIT;
