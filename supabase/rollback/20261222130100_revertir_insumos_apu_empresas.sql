-- Revierte 20261222130100: las copias de empresas vuelven al insumo anterior y los nuevos quedan inactivos.
-- Correrla antes que 20261222130000_revertir_insumos_apu.
BEGIN;
UPDATE public.catalog_task_yields y SET resource_id = old.id
  FROM (VALUES ('OF-ABE-004', 'OF-M-PPM', 'OF-M-PPL'), ('OF-CUB-016', 'OF-M-CNL', 'OF-M-CAN'), ('OF-ELE-107', 'OF-M-CPE', 'OF-M-CPA')) f(task_code, code, old_code)
  JOIN public.resources new ON new.organization_id IS NOT NULL AND new.code = f.code
  JOIN public.resources old ON old.organization_id = new.organization_id AND old.code = f.old_code
  JOIN public.master_tasks t ON t.organization_id = new.organization_id AND t.code = f.task_code
 WHERE y.master_task_id = t.id AND y.resource_id = new.id;
UPDATE public.resources r SET is_active = false
 WHERE r.organization_id IS NOT NULL AND r.code IN ('OF-M-PPM', 'OF-M-CNL', 'OF-M-CPE')
   AND NOT EXISTS (SELECT 1 FROM public.catalog_task_yields y WHERE y.resource_id = r.id);
COMMIT;
