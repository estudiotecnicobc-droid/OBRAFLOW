-- Revierte 20261226140000_fichas_wood_frame: las dos tareas de madera vuelven a quedar sin ficha.
BEGIN;
UPDATE public.master_tasks SET technical_sheet = NULL, updated_at = now()
 WHERE organization_id IS NULL
   AND ((code = 'OF-EST-228' AND technical_sheet->>'ficha' = 'WF-PAN') OR (code = 'OF-EST-211' AND technical_sheet->>'ficha' = 'WF-ENT'));
COMMIT;
