-- Revierte 20261222130000_corregir_insumos_apu: vuelve a los insumos anteriores y desactiva los nuevos.
BEGIN;
UPDATE public.catalog_task_yields y SET resource_id = old.id
  FROM (VALUES ('OF-ABE-004', 'OF-M-PPM', 'OF-M-PPL'), ('OF-CUB-016', 'OF-M-CNL', 'OF-M-CAN'), ('OF-ELE-107', 'OF-M-CPE', 'OF-M-CPA')) f(task_code, code, old_code)
  JOIN public.resources new ON new.organization_id IS NULL AND new.code = f.code
  JOIN public.resources old ON old.catalog_id = new.catalog_id AND old.code = f.old_code
  JOIN public.master_tasks t ON t.organization_id IS NULL AND t.code = f.task_code
 WHERE y.master_task_id = t.id AND y.resource_id = new.id;
UPDATE public.resources SET is_active = false
 WHERE organization_id IS NULL AND code IN ('OF-M-PPM', 'OF-M-CNL', 'OF-M-CPE');
COMMIT;
